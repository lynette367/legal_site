# IndieLegalTerms 数据驱动型 pSEO MVP：第一阶段研究与设计

> 更新（2026-12-13）：发布审核机制已由“律师人工审批作为强制条件”调整为 **AI 自动法律审核**。
> 保留 Supabase 法律数据库、官方来源核验、法律版本管理、确定性内容审核与发布门禁；发布门槛仍不是模型置信分数单独满足，
> 而是“确定性扫描无未匹配 claim + DeepSeek 整页筛查 pass + 官方来源即时复核 + 内容/法律知识库 hash 一致”的 fail-closed 门禁。
> AI 审核记录始终标记为自动筛查（`attorneyReview: not_performed`），不得标示为律师审核；无法核实或存在重大不确定性的内容自动修正、移除或阻止发布。
> 律师审批 API 保留为可选路径，不再是发布必要条件。详见 [legal-review-system.md](pseo-mvp/legal-review-system.md)。

状态：待产品/法律审核；本稿是研究交付，不授权开发或上线。  
研究基准日：2026-12-07。  
范围：Web Developer Contract Template、Photographer Contract Template。仅美国通用职业与来源设计；州法内容只在逐条核验后启用。

## 1. 建议结论

- 用 O*NET 作为职业职责与任务分类的主数据，用 BLS 作为可选的职业/就业背景数据，不把就业统计转化为法律或行业风险结论。
- 用官方法条/政府法律机构作为法律事实唯一发布依据。协会资料和合同样本只能产生待验证的业务主题，不能直接进入法律规则或复制条款文本。
- 每个事实/断言存为独立、带来源定位和版本的记录；AI 只做候选抽取、分类和实体匹配，不负责确认法律效力，也不生成可直接发布的法律断言。
- 用“职业 × 服务模式 × 交付物 × 商业风险/合同议题”的有限且有实际内容的页面模型，不做职业 × 痛点 × 城市组合页。
- MVP 先用少量人工审核过的来源记录和结构化内容。两页分别围绕网页实现交付、商业摄影拍摄/授权两类差异展开；未通过法律复核的州法区块默认不展示。
- 搜索需求、业务事实和法律依据分为三种证据域；搜索数据只决定用户需求/页面映射，不充当法律论据。

## 2. 数据源清单与采集边界

| 来源 | 适合提供 | 访问/批量能力 | 许可及采集边界 | MVP 决策 |
|---|---|---|---|---|
| [O*NET Database](https://www.onetcenter.org/database.html) | SOC 职业代码、职业标题、任务、工作活动、技能、知识、职业分类 | 可下载整库 ZIP/分文件，适合固定版本导入；有数据字典及数据库服务 API | 当前库 31.0，绝大多数内容 CC BY 4.0；保留归属、许可证链接并标注修改；逐项排除表中第三方数据例外 | 主职业事实源；保留版本号、文件名、行号/记录 ID 和导入批次 |
| [O*NET Web Services](https://services.onetcenter.org/reference/start/overview) | 按职业查询最新职业数据 | REST/JSON、OpenAPI 3.1；需注册组织/项目并获批；服务建议在高请求时缓存，条款约 5 次/秒和每日约 10,000 次指导值（执行前复核具体 Terms） | 必须遵守服务条款、登记正式站点、邻近展示归属链接；返回数据不可实质改写；第三方来源有单独许可 | 适合小规模 refresh/验证；不要用来抓全站或去掉归属；MVP 离线数据优先 |
| [BLS Public Data API](https://www.bls.gov/developers/) | 劳动力统计背景；不能证明客户合同实践/法律风险 | HTTPS GET/POST；API v2 注册后每日 500 queries、每 query 50 series、20 年；匿名分别 25/25/10；50 requests/10 seconds；没有完整 series catalog，需先确定 series ID | 使用 API 后注明获取日期，并注明 BLS 不对提取后的分析背书；不使用 BLS logo | 第二阶段按需引入；缓存/版本化，展示统计年份和来源脚注 |
| [BLS OEWS 下载区](https://www.bls.gov/oes/data.htm) | 职业就业、工资和地区/行业切片 | 提供年度表格及文本文件，可整批下载，能避免 API 逐 series 请求 | 标注调查年份、下载日期、抽样误差；不要据工资推断自由职业收费 | 可用于职业指南的“就业背景”可选卡片；不用于模板事实必填 |
| [U.S. Copyright Office](https://www.copyright.gov/) / [Circular 30](https://www.copyright.gov/circs/circ30.pdf) / [Circular 42](https://www.copyright.gov/circs/circ42.pdf) | 联邦版权规则解释、摄影作品注册/作者的一般说明、work made for hire 官方通俗解释 | HTML/PDF 页面；没有统一 API；定期手动/自动检查页面变更，不以抓取频率替代版本检查 | 政府法条/事实可引用；解释性出版物保留来源、标题、版本，避免复制长段落；具体作品/图片不采集 | 法律主题候选与复核依据。引用具体法条时优先链接美国法典官方文本 |
| [U.S. House U.S. Code](https://uscode.house.gov/) / [Title 17 §201](https://uscode.house.gov/us/usc/119-134/t17/s201/) / [§204](https://uscode.house.gov/us/usc/t17/chapter2.html) | 版权初始归属、work made for hire、版权转让书面形式等联邦法文本 | 官方网页、按标题/章节访问；无正式公开 API SLA；可按章节版本化拉取并保留文本哈希 | 法律文本可引用；原文按最小必要范围呈现并优先链接官方法条；不要把解释性文字混进法条 | 首批法律规则样本，须法律审核后发布简明摘要，不机械套用到每个具体事实 |
| [California Legislature / Legislative Information](https://leginfo.legislature.ca.gov/) | 加州法规、法案、章节法和修订轨迹 | 官网按法典/法案网页查询；立法信息也有 [PUBINFO 批量数据](https://downloads.leginfo.legislature.ca.gov/)（年度大包、日更包及说明文档）；没有承诺稳定的通用法律 API | 法条版本、法案年份、章节法和生效日期必须同时记录；抓到旧法案版本不等于当前有效法；留存官方来源和修订检查 | 对任何加州规则先从现行法典核对，再对照已签署章程/修订。发现当前法典定位、修正或适用范围不确定时不发布。本轮未将 SB 988 的具体条文写入可发布种子 |
| [California DIR/DLSE](https://www.dir.ca.gov/dlse/FAQ_IndependentContractor.htm) | 执法机构解释、雇员分类常见问题 | HTML，无公开批量 API；低频抽查版本 | 机构解释有帮助但不替代法条/判例；引用要说明为机构指引 | 人工复核用的辅助来源，不能仅靠其页面生成规则 |
| [ASMP](https://www.asmp.org/) | 摄影行业术语、合同议题线索（拍摄范围、用途授权、取消、模特/物业授权等） | 公开指南/网页；部分合同和文件库仅会员访问；无确认的公共 API/批量许可 | ASMP 宣称合同模板为会员权益/律师制作文件；不得爬取会员资源或复用模板文本。公开指南仅提取概念线索，并记录访问页/许可状态 | 主题发现和人工专家访谈；不作为法律事实或合同正文数据源 |
| [AIGA Standard Form of Agreement](https://www.aiga.org/resources/aiga-standard-form-of-agreement-for-design-services) | 可作为数字设计服务协议结构参考（定义、服务、交付物、最终作品/预备作品、第三方素材） | 官方 PDF 下载，无官方结构化 API | AIGA 文档为有版权的表达。仅做研究性概念标注；不复制文本、段落、条款结构或变体；确认单独许可后才可保留全文/机器解析 | web developer 相邻领域参考，不直接搬用到模板 |
| 政府采购合同/公开合同附件（如 SAM.gov 公告附件及联邦机构合同样本） | 实际项目范围、交付验收、变更和付款字段示例 | 各机构/平台不同；SAM.gov 有 API/下载能力但附件抓取和开放使用条款需要逐来源检查 | “公开可下载”不自动等于可再发布/批量复制；政府作者作品与承包商作品的权利可能不同；必须记录合同当事方、版权声明、附件许可及来源 | 小样本人工研究，只抽取字段主题，不采条款原文；首批可不纳入发布数据 |
| 联邦/州法规与判例、官方标准表单 | 可验证的法律文本与监管例子 | 各站点各异；Cornell 等二级镜像仅辅助查找，回到官方版本核验 | 规则要有法域、引用、有效期、核验人和复核时间；判例需准确区分 holding/dicta/法院层级 | 作为发布法律信息的必要来源，不用协会博客/搜索摘要替代 |
| Google Search Console Search Analytics API | 本站真实 query、page、country、device、click/impression/CTR/position 表现 | OAuth/只读 scope；按属性查询。单次最多 25,000 rows，受数据完整性、保留期、每日行数和动态 quota 限制；API 可能只返回 top rows | 仅是本站被展示/点击的 query 证据，不代表总市场搜索量；数据遵守 Google API 使用/隐私条件，勿把低量 query 当作用户个人身份 | MVP 搜索需求的首方行为来源；仅已验证属性有数据后采集 |
| Google Ads Keyword Planner / Google Ads API KeywordPlanIdeaService | keyword ideas、12 个月平均及逐月历史搜索量、广告竞争指标 | API 需 Google Ads 账号、OAuth、developer token/访问级别；每次最多 10,000 terms；keyword planning 方法 1 request/sec/CID；历史指标按月刷新。Keyword Planner UI 可人工导出 | 搜索量为定向条件下的估算/聚合值；只作需求强弱线索，不是精确人数或自然排名预测；遵守 API/广告数据使用条款，不公开未经许可的原始数据 | 后续可做商业需求估计；未接入前不得虚构 volume/CPC |
| Bing Webmaster Tools API | 已收录站点的关键词、自然排名和流量表现 | 已有 REST API；旧 SOAP/POX API 于 2026-08-31 计划退役，应只考虑 REST | 仅为本站 Bing 表现，不能说明 Google/全市场需求；需站点验证及账号授权 | 第二阶段可作为独立搜索来源，保留 engine 标记 |
| Google Trends | 相对时间序列/地域兴趣比较 | Trends UI 可人工研究；Google Trends API 目前是限量 alpha、需申请；另有 BigQuery 公共 Top/Rising queries 数据集，但它不是任意 term 的完整量表 | 归一化相对指数，不等于绝对搜索量；低量 term 可为 0；必须标记地区、时间窗、查询/topic 类型、查询组和获取方法 | 可选趋势佐证；首批 schema 接受手工采样但标为辅助证据 |

### 合同/参考资料的版权处理

美国版权局指出，事实、理念、系统和方法本身通常不受版权保护，但原始表达可以受到保护；联邦政府职务作品的版权状态与协会/私人模板不同。故采集时存“合同议题、字段、来源、版权状态”，不存整段合同正文。公开合同只记录结构事实和必要定位信息；除非明确授权或逐一确认公共领域/许可，否则不下载、训练或重新发布全文。

## 3. 可重复的采集、结构化、去重与验证流程

1. **Source Registry**：登记来源 URL、publisher、source_type、许可/使用条件、允许字段、抓取方式、频率、last_checked_at、负责人、robots/服务条款复核。来源未通过许可检查则禁止自动采集。
2. **Fetch（幂等）**：每个 connector 以固定 source key + 发布版本/发布日期 + URL 生成 batch；保存原始响应到不可变对象存储或 raw 表、HTTP 元数据、SHA-256、下载时间与来源 ETag/Last-Modified。相同 hash 不重复建 raw 版本；保留失败重试与断点信息。
3. **Extract**：结构化格式按数据字典解析；HTML/PDF 分页提取，记录页码/表格/段落定位；PDF OCR 结果只作候选并标记 extraction_method/confidence。原始文件和派生文本分层保存，便于纠错。
4. **AI 结构化（候选层）**：schema-constrained 输出职业、服务、交付物、风险议题、条款主题、法律规则候选及证据 spans；每项必须包含 raw source ID、精确定位、原句片段、模型/提示版本和置信度。业务事实写入 `pseo_business_evidence`，法律候选进入 Legal Knowledge Base 的待审核记录；AI 不得编造缺失字段，不得把“常见业务风险”改写成法律义务。无法找到支持 span 的输出拒绝入库。
5. **规范化与去重**：确定性规则做 whitespace/case/Unicode、SOC/code、法条引用规范化；实体用稳定外部 ID + normalized key 去重；同义词用 alias 表保留；文本近似匹配仅生成 review queue，不自动合并。跨来源相同事实可多对多挂 source evidence，不能丢掉来源差异或许可信息。
6. **验证门**：职业信息需与 O*NET code/title/version 一致；法条需对官方当前文本比对 section、辖区、有效日期及修订，且第二人复核；来源许可状态有效；所有页面事实有可展示/内部溯源证据；争议、推断、过期或只由二级资料支持的法律断言状态设为 `blocked`。
7. **发布快照**：仅 `approved` 数据进入不可变 `content_release`；保存审核者、批准时间、源版本和页面输入 hash。发布时生成 page snapshot/last reviewed date。更新产生新版本，旧记录保留；撤回/法律变化可按 rule ID 反查所有页面。
8. **周期复查**：职业库季度检查版本更新；BLS 按年度下载；法律官方源每月 diff 或在发布前检查，重大法律变动告警并暂停相关规则；协会来源低频人工检查，遵守站点条款/robots，不绕过登录、CAPTCHA 或速率限制。

建议 AI 状态机：`discovered → fetched → extracted → candidate → verified → approved → published`；许可失败、来源失效或法律不确定可进入 `blocked / withdrawn`。发布门槛不能由模型置信分数单独满足。

## 4. 统一最终 Schema 与法律审核工作流

本节是唯一的最终 Supabase Schema；第 10 节只保留搜索需求域的字段细节，并引用本节的共享来源/采集批次表。旧版 `pseo_source`、`pseo_source_version`、通用 `pseo_evidence`、通用 `pseo_claim` 及 `pseo_ingest_run` 统一替换为下表命名，避免同一数据重复建模。已有 NextAuth、订单、用户等模型保持原样；pSEO 表复用当前 Postgres/Supabase，不另建独立 schema 或搜索引擎。

### 4.1 精简表清单

| 域 | 表 | MVP 字段/约束 | 用途与自动化边界 |
|---|---|---|---|
| 来源共用 | `pseo_source` | `id`, `source_key` UNIQUE, `domain` (`business`,`legal`,`search`), `provider?`, `property_id?`, `engine?`, `publisher`, `source_type`, `canonical_url`, `license_name/url`, `terms_url`, `allow_store`, `allow_redistribute`, `access_method`, `checked_at`, `status` | 三个证据域共用来源与许可登记；搜索属性/引擎信息只对 search 来源填写。每条证据仍写入本域专属证据表。不得将来源注册表当作证据表。 |
| 来源共用 | `pseo_source_version` | `id`, `source_id`, `external_version`, `published_at`, `retrieved_at`, `content_hash`, `locator_scheme`, `parser_version`, `status` | 来源版本、抓取快照 hash 和 parser 版本；默认不在 Supabase Storage 存整份网页/PDF，原始材料仅按许可及免费配额需要保存。 |
| 来源共用 | `pseo_ingest_run` | `id`, `source_id`, `source_version_id?`, `run_type`, `request_fingerprint`, `started_at`, `finished_at`, `status`, `records_seen/accepted/rejected`, `error_summary` | 共用幂等采集/复核作业审计。凭据不入库；API payload 不长期复制到多个表。 |
| 职业/业务 | `pseo_occupation` | `id`, `slug` UNIQUE, `name`, `soc_code`, `taxonomy`, `status`, `summary` | 职业主体；SOC 与 taxonomy 建唯一约束，不按来源版本重复造职业实体。 |
| 职业/业务 | `pseo_service` | `id`, `occupation_id`, `slug`, `name`, `description`, `status` | 职业下服务类型。 |
| 职业/业务 | `pseo_deliverable` | `id`, `slug` UNIQUE, `name`, `kind`, `format`, `description` | 可复用交付物词典。 |
| 职业/业务 | `pseo_service_deliverable` | `service_id`, `deliverable_id`, `stage`, `notes`, `claim_type`, `status` | 服务与交付物关系；`claim_type` 明确 source fact 或 editorial inference。 |
| 职业/业务 | `pseo_risk` | `id`, `slug` UNIQUE, `name`, `risk_type`, `description`, `status` | 业务/项目风险目录；不是法律结论。 |
| 职业/业务 | `pseo_service_risk` | `service_id`, `risk_id`, `rationale`, `claim_type`, `status` | 风险映射与推断依据。 |
| 职业/业务 | `pseo_clause_topic` | `id`, `slug` UNIQUE, `name`, `purpose`, `topic_type`, `status` | 合同讨论议题，不存第三方模板正文或未经审核的合同条款。 |
| 职业/业务 | `pseo_occupation_clause` | `occupation_id`, `service_id?`, `clause_topic_id`, `priority`, `reason`, `status` | 职业/服务与合同议题关联。 |
| 业务证据 | `pseo_business_evidence` | `id`, `source_version_id`, `raw_record_key`, `locator`, `fact_summary`, `quote_excerpt?`, `evidence_type` (`source_fact`,`editorial_inference`), `extraction_method`, `review_status` | O*NET、NIST、行业公开资料等职业/商业事实证据；引用最小必要，AI 抽取项保留来源定位及模型/规则版本。 |
| 业务证据 | `pseo_business_evidence_link` | `business_evidence_id`, optional target FK (`occupation_id`, `service_id`, `deliverable_id`, `risk_id`, `clause_topic_id`), `relation_note`; CHECK 恰有一个 target | 将证据明确连到职业/服务/交付物/风险/合同议题，确保每个页面数据节点可追溯；同一证据可关联多个节点，不复制证据行。 |
| 搜索需求 | `search_evidence` | `id`, `source_version_id`, `ingest_run_id`, `external_row_key`, `observed_at`, `date_from/to`, `country/region`, `locale`, `device`, `search_type`, `query/page`, `metric_kind/value/unit`, `metric_context`, `payload_hash` | 搜索原始观察/估值，和法律证据无 FK 关系。详细字段见第 10 节。 |
| 搜索需求 | `search_patterns` | `id`, `pattern_key` UNIQUE, `label`, `definition`, `intent_family`, `version`, `status` | 可复用搜索词模式，不代表真实搜索发生。 |
| 搜索需求 | `search_terms` | `id`, `normalized_term`, `display_term`, `locale`, `country_code`, `intent_label`, `term_origin`, `status`；UNIQUE (`normalized_term`,`locale`,`country_code`) | term 主体与来源状态；未观察的编辑种子需明确标为假设。 |
| 搜索需求 | `search_term_pattern` | `search_term_id`, `search_pattern_id`, `match_method`, `review_status` | term 与模式多对多。证据定位保留在 `search_evidence`，避免复制证据。 |
| 搜索需求 | `demand_clusters` | `id`, `cluster_key` UNIQUE, `name`, `intent_family`, `cluster_method/version`, `market_scope`, `status`, `reviewed_at` | 需求簇；AI 聚类为候选，批准后才参与页面映射。 |
| 搜索需求 | `demand_cluster_terms` | `demand_cluster_id`, `search_term_id`, `membership_score`, `reason`, `review_status`, `valid_from/to` | 需求簇成员及加入/退出依据。 |
| 页面/发布 | `pseo_content_release` | `id`, `page_key`, `slug`, `version`, `payload_hash`, `status`, `created_at`, `approved_at/by`, `published_at`, `last_reviewed_at`；UNIQUE (`page_key`,`version`) | 页面内容不可变发布快照；只保存当前及必要历史版本，JSONB payload 仅用于页面结构化内容。 |
| 页面/发布 | `page_mapping` | `id`, `demand_cluster_id`, `content_release_id`, `mapping_role`, `rationale`, `status`, `reviewed_at/by`, `valid_from/to` | 需求簇映射到页面快照；每簇默认最多一个 primary 页面。 |
| 法律知识库 | `legal_rules` | `id`, `rule_key`, `jurisdiction`, `citation`, `rule_type`, `rule_summary`, `effective_from/to`, `recorded_at`, `source_version_id`, `status`, `review_due_at`, `approved_at/by`；UNIQUE (`rule_key`,`source_version_id`) | 一个官方来源版本下的法律规则知识记录；`status`: candidate/extracted/verified/approved/retired。法律内容需审核批准后才可供发布层读取。 |
| 法律知识库 | `legal_evidence` | `id`, `legal_rule_id`, `source_version_id`, `locator`, `evidence_summary`, `quote_excerpt?`, `evidence_role`, `verified_at/by` | 法规/判例/监管材料的法律证据；与业务、搜索 evidence 分开。 |
| 法律知识库 | `pseo_rule_applicability` | `id`, `legal_rule_id`, `occupation_id?`, `service_id?`, `conditions_json`, `applicability_summary`, `status`, `reviewed_at/by` | 规则对业务/职业的条件化适用关系；不得仅凭职业代码推断某用户受某法覆盖。 |
| 页面法律审核门 | `page_legal_review` | `id`, `content_release_id`, `content_hash`, `legal_kb_revision`, `review_engine_version`, `status`, `risk_level`, `report_json`, `started_at`, `completed_at`, `reviewed_at/by` | 自动审核一次页面快照的报告与审批状态；唯一幂等键为 (`content_hash`,`legal_kb_revision`,`review_engine_version`)。 |
| 页面法律审核门 | `page_legal_claim` | `id`, `review_id`, `claim_key`, `claim_text`, `locator`, `claim_type`, `risk_level`, `analysis_json`, `status` | 从页面抽取的法律断言、所在区块、支持性/时效性/绝对化风险及模型解释。 |
| 页面法律审核门 | `page_legal_dependency` | `page_claim_id`, `legal_rule_id`, `legal_source_version_id`, `dependency_role`, `applicability_result`, `rule_status_at_review` | 页面断言依赖的规则及源版本快照；反向查找法律变化影响的页面。 |

### 4.2 两套相连但职责独立的机制

#### A. Legal Knowledge Base & Review（法律知识库及核验）

负责法律知识的可复用采集、结构化、版本化与审批，不负责决定某一页面能否发布。

1. **来源监控与采集**：按 `pseo_source` 中允许的官方来源运行 `pseo_ingest_run`；保存版本元数据/哈希，不做高频全站爬取，也不将未经许可的大文件塞入 Supabase 免费 Storage。
2. **变更检测与增量抽取**：比较新旧 `pseo_source_version.content_hash`、法条定位和标题；无变化则跳过重抽取。有变化时仅处理差异章节，AI 生成候选 `legal_rules` 和 `legal_evidence`，必须同时产出精确 citation/locator、法域、有效日期候选和原始出处关联。
3. **自动核验预检**：确定性程序核对官方域名、法条编号格式、版本/日期、规则字段完整性、引用 span 是否存在、旧规则冲突及重复项。模型仅可提取/比对/总结，不可自行宣告现行有效或批准法律结论。
4. **人工复核队列**：仅把变化、冲突、适用范围模糊、来源版本缺失、低置信度和高风险候选送交法律审核者。审核者批准规则及适用条件后，状态变为 `approved`；旧版本保留并 `retired`，不覆写历史。
5. **可复用输出**：批准规则可供任意页面审核任务匹配；知识库不直接把规则注入页面或 AI 合同生成。生成器未来只可使用明确 allowlist 的批准规则版本。

#### B. Page Legal Review & Publication Gate（页面法律审核及发布门）

负责自动检查一个具体 `pseo_content_release` 页面快照，生成可追溯报告，并决定该快照是否可发布。法律知识库变更与本机制通过版本依赖相连。

1. 对候选页面固定 `content_hash`；以规则/法律表述抽取器（pattern + NER/LLM）提取法律断言、金额/期限/救济、法域、适用对象、确定性措辞及页面定位，写入 `page_legal_claim`。非法律业务建议分类为非法律内容，降低误报。
2. 使用 citation/关键词实体匹配和语义检索查找 `status=approved` 的 `legal_rules`，并读取其 `legal_evidence`、source version、生效期及 `pseo_rule_applicability`。**匹配不等于核验通过**；必须检查页面措辞是否被证据支持、是否遗漏条件/例外、规则在目标日期是否有效、适用关系是否经审核。
3. 规则缺失、冲突、过期、适用条件不明、引用错配或绝对化表述进入高风险报告；模型生成建议改写和证据定位，但不自动改写或自动批准法律文字。非法律但风险低的内容可自动通过基础完整性检查。
4. 生成 `page_legal_review.report_json`：页面 hash、规则库 revision、抽取 claim、支持/冲突证据、条件检查、风险等级、规则/证据 ID、机器置信度、未决项及建议。低置信度或高风险必需法律人员审核；只含非法律内容、且扫描无未匹配法律断言的页面可走自动门。
5. 发布 gate：只有最新内容 hash 对应 `approved` review，且不存在 block 风险/未解决法律断言时，页面状态才可进入 `approved/published`。候选规则、仅有搜索证据支持的结论、外部协会资料、未审批法律规则都不能成为发布支持证据。

### 4.3 页面—法律版本依赖与自动重新审核

- 每次 review 固定 `content_hash`、`legal_kb_revision`（可用所引用规则版本集合的确定性 hash）和 `review_engine_version`。页面文字或可见结构变更生成新 `pseo_content_release`/payload hash 并强制新审核；只改样式且不改文本/结构时可按 hash 规则跳过重审。
- `page_legal_dependency` 记录每条 claim 所依赖的 `legal_rules.id` 与 `pseo_source_version.id`。新法条版本、规则状态从 approved 转为 retired、有效期/适用范围变化、证据撤回时，按依赖表反查受影响 claims/pages，并自动排入重新审核队列。
- 重审完成前，保留最近一次审查报告，但对受影响页面标记 `review_stale`；若变更可能影响核心结论，则发布门阻止新发布，并按运营策略暂时下线或隐藏受影响的法律区块。不得把旧审核沿用到新 hash/新法律 revision。
- 增量原则：未变化页面+未变化依赖规则+相同审核引擎版本可复用审查结果；仅重跑变更页面、变更规则关联页面和低置信/过期队列，减少重复人工阅读。

### 4.4 Supabase 免费版下的实施约束

- 优先在现有 Supabase Postgres 项目复用数据库、认证与迁移管理；不新增专用数据库/向量服务。MVP 使用 Postgres 全文/精确 citation 匹配，只有在证据规模和质量证明必要后才评估 embeddings。
- 不存源网站整页副本或重复原文；保存许可允许的最小摘录、locator、hash、解析摘要和版本元数据。文件超出免费容量时保留外部官方 URL/哈希，不自动下载归档。
- 先仅采集两职业及其必要的联邦法律候选，不做州法批量导入。搜索数据按天/周聚合已有来源，原始记录按保留周期清理；不要无限保留高基数 query/page 明细。
- `report_json`/`conditions_json`/`metric_context` 可用 JSONB；可检索实体、状态、日期、版本、FK 使用关系列和索引。只给公开页面读发布视图；所有候选、证据、review report、依赖和授权字段服务端受 RLS 保护。
- MVP 可先用同一张 `pseo_source` + `pseo_source_version` + `pseo_ingest_run` 管来源元数据和运行记录；证据本体严格按 `pseo_business_evidence`、`search_evidence`、`legal_evidence` 分离，避免重复存储和跨域误用。

### 4.5 约束与发布不变量

唯一键建议：`pseo_source.source_key`；`pseo_source_version(source_id,external_version/content_hash)`；`pseo_occupation(taxonomy,soc_code)`；`pseo_content_release(page_key,version)`；`legal_rules(rule_key,source_version_id)`；`search_terms(normalized_term,locale,country_code)`；审核幂等键见 `page_legal_review`。法律规则采用有效时间与记录时间（`effective_from/to` vs `recorded_at`），不可混为一个更新时间。搜索证据没有 FK 通路进入法律规则；法律区块只能读取已批准、当前有效且适用条件已批准的规则版本。

## 5. 有出处的结构化样本（候选数据，不是法律意见）

以下 O*NET 数据摘取并压缩为短事实，来源页显示为 2026 数据版本。`inference` 表示由职业任务映射到页面/合同讨论主题的产品推断，发布前应标记为编辑性建议，而非 O*NET 或法律事实。

```json
[
  {
    "occupation": {"slug": "web-developer", "label": "Web Developers", "soc_code": "15-1254.00", "source_id": "onet", "source_url": "https://www.onetonline.org/link/details/15-1254.00", "source_version": "O*NET OnLine 2026"},
    "service": {"slug": "website-application-development", "label": "Website / web application development", "kind": "service_family", "inference": true},
    "source_facts": [
      {"fact": "Develop or maintain websites/web applications using scripting, authoring and content-management tools.", "onet_task_category": "Core", "source_locator": "Occupation-Specific Information > Tasks", "source_excerpt": "Design, build, or maintain Web sites..."},
      {"fact": "Write supporting code for web applications or websites.", "onet_task_category": "Core", "source_locator": "Occupation-Specific Information > Tasks"},
      {"fact": "O*NET detailed activities include software performance testing, databases, backups, security monitoring, client support and documenting development procedures.", "source_locator": "Detailed Work Activities"}
    ],
    "deliverables": [
      {"slug": "implemented-website-or-web-app", "label": "Implemented website or web application", "basis": "O*NET task", "inference": false},
      {"slug": "source-code", "label": "Supporting/source code", "basis": "O*NET task", "inference": false},
      {"slug": "test-and-handoff-notes", "label": "Test results and handoff notes", "basis": "O*NET activities: test performance/document procedures", "inference": true}
    ],
    "contract_topics": [
      {"topic": "scope_and_acceptance", "reason": "Tasks include implementation, maintenance and testing; define which of these is in scope and how acceptance is recorded.", "kind": "business_design_inference"},
      {"topic": "hosting_credentials_and_third_party_services", "reason": "O*NET notes application databases/integration; identify account ownership, access and excluded vendor fees.", "kind": "business_design_inference"},
      {"topic": "maintenance_and_security_responsibilities", "reason": "Backups/security monitoring are among listed work activities; clarify whether they are included and for what period.", "kind": "business_design_inference"}
    ],
    "legal_rules": [],
    "review_status": "candidate; no legal rule asserted"
  },
  {
    "occupation": {"slug": "photographer", "label": "Photographers", "soc_code": "27-4021.00", "source_id": "onet", "source_url": "https://www.onetonline.org/link/details/27-4021.00", "source_version": "O*NET OnLine 2026"},
    "service": {"slug": "commercial-photo-assignment", "label": "Commercial photography assignment", "kind": "service_family", "inference": true},
    "source_facts": [
      {"fact": "Photograph people, products or other subjects; create finished images using editing software.", "source_locator": "Occupation overview"},
      {"fact": "Determine project goals, locations and equipment needs by studying assignments and consulting clients/advertising staff.", "onet_task_category": "Core", "source_locator": "Occupation-Specific Information > Tasks"},
      {"fact": "O*NET lists licensing use of photographs through stock agencies as a supplemental task.", "onet_task_category": "Supplemental", "source_locator": "Occupation-Specific Information > Tasks"}
    ],
    "deliverables": [
      {"slug": "edited-digital-images", "label": "Edited digital images", "basis": "O*NET occupation overview", "inference": false},
      {"slug": "shoot-plan", "label": "Shoot plan (goals/location/equipment)", "basis": "O*NET task", "inference": true},
      {"slug": "image-usage-license", "label": "Usage license description", "basis": "O*NET supplemental licensing task + Copyright Office materials", "inference": true}
    ],
    "contract_topics": [
      {"topic": "shot_scope_and_locations", "reason": "O*NET lists assignment goals, locations and equipment planning.", "kind": "business_design_inference"},
      {"topic": "image_selection_and_editing_rounds", "reason": "The occupation overview identifies editing to create finished images; set selection/editing boundaries.", "kind": "business_design_inference"},
      {"topic": "usage_scope_term_territory_media", "reason": "Usage permission is a distinct business choice; do not assume a copyright transfer.", "kind": "business_topic; legal review for wording"},
      {"topic": "model_property_release_responsibility", "reason": "Potentially relevant depending on subject and intended use; requires jurisdiction/use-specific validation.", "kind": "candidate only"}
    ],
    "legal_rules": [
      {"citation": "17 U.S.C. § 201(a), (b), (d)", "verified_summary": "Copyright initially vests in the author(s); work-made-for-hire treatment has statutory conditions; copyright ownership can be transferred.", "source_url": "https://uscode.house.gov/us/usc/119-134/t17/s201/", "applies_automatically_to_every_client_job": false, "review_status": "official-source checked; attorney approval required before publication"},
      {"citation": "17 U.S.C. § 204(a)", "verified_summary": "A transfer of copyright ownership generally requires a signed writing by the owner/authorized agent.", "source_url": "https://uscode.house.gov/us/usc/t17/chapter2.html", "applies_automatically_to_every_client_job": false, "review_status": "official-source checked; attorney approval required before publication"}
    ]
  }
]
```

样本中的 O*NET 来源：[Web Developers](https://www.onetonline.org/link/details/15-1254.00)、[Photographers](https://www.onetonline.org/link/summary/27-4021.00)。版权规则来源：[17 U.S.C. § 201](https://uscode.house.gov/us/usc/119-134/t17/s201/)、[17 U.S.C. § 204](https://uscode.house.gov/us/usc/t17/chapter2.html)。照片作者/注册的解释参见 [U.S. Copyright Office Circular 42](https://www.copyright.gov/circs/circ42.pdf)。本样本仅为可追溯的种子条目；AI 衍生关系、适用范围和合同措辞均需人工审核。

## 6. 现有 Next.js 复用评估

检查到的当前实现：

- `app/contracts/[slug]/page.tsx` 由 `data/seoPages.ts` 的静态数组/Map 驱动，`generateStaticParams()` 预生成已登记 slug；页面使用 Scenario Engine 组件，但页面文案按 `painPipeType` 带有 SB 988 权利说明/CTA。
- `data/professions.ts` 当前包含 copywriter、graphic designer、web developer、photographer 等职业及固定模板文本；已有 web developer 与 photographer slugs，但字段、痛点和 `contractSnippet` 是旧静态文案，需要在新数据批准后决定替换/映射，不能不经审查直接发布。
- `app/contracts/generator` 有 UniversalContractGeneratorClient 和独立的 SB988GeneratorClient；现有生成器依赖 query 参数/客户端表单，不等价于带引用的职业事实数据模型。可先复用通用生成器入口和既有 form shell，职业/交付物配置要从批准版结构化数据读取。
- `app/guides/[slug]/page.tsx` 基于 professions 数组并把 SB 988 作为主模板内容，法律断言存在写死文案；适合参考版式/内部链接组件，不应直接作为两页通用 pSEO 内容源。
- `app/sitemap.ts` 从 `professions`、`allSeoSlugs`、`allComplianceSlugs` 生成静态 URL。新增页面须明确发布状态过滤、固定 canonical、lastModified 来自内容审核/发布版本；不能把 draft/candidate slug 放入 sitemap。
- 当前路由允许通过 `generateStaticParams` 预生成路径；如果数据仍为 TS 文件，能先证明两页静态生成；若目标为 Supabase 动态发布，要评估 build-time fetch/缓存和部署失败策略，避免构建时依赖实时 DB。MVP 建议 content release 发布快照作为构建输入，ISR/按需刷新放到后续。

安全复用顺序：先复用面包屑、FAQ、CTA/生成器表单壳、站点布局和 sitemap 框架；先不要复用 SB 988 声明、旧的自动 FAQ JSON-LD、旧 contract snippets 或职业痛点文案。发布前应确保 FAQ 可见内容与 JSON-LD 完全一致、每条法律主张旁有来源/辖区/复核日期。

## 7. 两个首发页面实施计划

URL 建议（仅建议；未批准前不创建/发布）：

- `/contracts/web-developer-contract-template`
- `/contracts/photographer-contract-template`

页面差异来自服务/交付物，不来自地点词拼接：

- **Web Developer**：服务范围选择（新建/改版/维护/集成）、阶段与验收、代码/配置/第三方服务边界、维护与上线后责任议题；提供“生成项目范围清单/通用协议输入”的产品入口，提示技术字段是需双方约定的商务事项。
- **Photographer**：细分商业拍摄（产品/人像/活动等）选择、拍摄日与交付规格、精选/编辑轮次、图片用途授权要素（媒介/地域/期限/独占性）、模特/场地授权责任的条件化提示；版权法律摘要只启用经法律审核的规则，不默认“付款后版权自动转移”或“未付款自动丧失许可”。
- 两页共用组件：事实卡（O*NET 来源与数据版本）、服务选择、交付物列表、合同议题清单、带来源的法律提示（如通过审核）、相关工具入口、编辑复核日期。每页只呈现有来源、能帮助用户决策的内容，不为凑字数扩写文章。
- SEO 元数据使用固定、清晰且相异的标题/描述；自 canonical 指向本页；Breadcrumb/FAQ 结构化数据只输出页面实际显示且验证过的内容；不输出 LegalService/Review/Rating 等不真实 schema。

### 阶段门

1. **本阶段（已完成交付）**：源目录、采集边界、流程、Schema、种子数据和复用方案；等待用户批准。
2. **批准后的开发阶段**：定义来源适配器/人工种子文件与 schema 校验；在隔离环境创建迁移草案/seed（不推生产）；实现两条路由读取批准的 content release；不改既有 slug；对 sitemap 做只增量发布的状态过滤。
3. **内容审核**：职业事实、业务推断、法律内容分别签核；法律条文必须来自官方当前版本，逐个核对辖区/生效日期/适用条件/救济，不确定则删除该法条内容而保留中性合同主题。
4. **上线前验收**：独立 staging 预览并核对旧 URL、页面事实、引用和生成器预填参数。没有用户批准不部署，不写生产数据库，也不让新 URL进入生产 sitemap。

## 8. 上线验收标准（建议）

**数据及许可**

- 两职业至少各有 1 个正式 occupation 记录、2 个服务族、3 个交付物、3 个合同议题；每条外部事实至少有一个可定位 source evidence、来源版本、许可状态和抓取时间。
- 所有 O*NET 数据的网页归属和 CC BY 4.0 链接完整，改写/映射项明确标为编辑转换；BLS 如使用则显示年份、访问日和 BLS 免责声明。
- 协会/合同样本没有未经许可复制的正文；来源表完成条款/robots/商业再发布检查。
- 采集重复运行不生成重复实体；来源版本改变能产生新版本并保留旧审计记录；无法解析/无证据记录进入拒绝或人工队列。

**法律与事实**

- 页面每个法律断言均有官方 primary source、citation、jurisdiction、effective date、verified_at、reviewer 和 review_due_at；未批准或过期规则无法被渲染/API 返回。
- 加州规则经现行法典与生效/修订法交叉校验；职业属于某 SOC 分类本身不自动证明某个人或服务符合某法的适用条件。
- 所有 AI 输出能从页面断言追到证据 span 和原始来源版本；缺少支持的内容不发布。

**页面及 URL**

- staging 的两页返回 200、唯一 H1、相异且准确的 title/description、正确 canonical、无空数据/占位符、适配移动端且服务/交付物内容彼此不同。
- 页面显示事实来源与审阅时间；可见 FAQs 和 JSON-LD 一致。生成器入口携带的字段能在现有 generator 端正确读取，未验证法律文字不进入生成合同。
- sitemap 仅包含明确 published 的两页；draft/blocked 页面不进 sitemap。现有 URL 的 canonical/状态不因本项目改变；无批量 slug 产生。
- 生产发布需单独批准；本阶段不创建线上路由、不运行 migration、不触碰 Supabase/生产环境。

## 9. 资料链接与关键核验点

- O*NET 许可：[license overview](https://www.onetcenter.org/license_agreements.html)、[database license/download](https://www.onetcenter.org/database.html)、[Web Services data license](https://services.onetcenter.org/help/license_data)、[Terms](https://services.onetcenter.org/terms)。
- BLS：[API overview](https://www.bls.gov/developers/)、[API FAQ/rate limits](https://www.bls.gov/developers/api_faqs.htm)、[terms](https://www.bls.gov/developers/termsOfService.htm)、[OEWS bulk data](https://www.bls.gov/oes/data.htm)。
- 搜索需求：[Search Console Search Analytics API](https://developers.google.com/webmaster-tools/v1/searchanalytics/query)、[GSC quotas](https://developers.google.com/webmaster-tools/limits)、[Google Ads Keyword Planning](https://developers.google.com/google-ads/api/docs/keyword-planning/overview)、[historical metrics](https://developers.google.com/google-ads/api/docs/keyword-planning/generate-historical-metrics)、[Keyword Planning quotas](https://developers.google.com/google-ads/api/docs/best-practices/quotas)、[Google Trends API alpha](https://developers.google.com/search/apis/trends)、[Trends methodology FAQ](https://support.google.com/trends/answer/4365533?hl=en)、[Trends BigQuery dataset](https://support.google.com/trends/answer/12764470?hl=en)、[Bing Webmaster API](https://learn.microsoft.com/en-us/bingwebmaster/)。
- 行业参考：[ASMP code of conduct](https://www.asmp.org/membership/code-of-conduct/)、[ASMP member document library](https://www.asmp.org/academy/visit-asmp-document-library/)、[AIGA agreement resource](https://www.aiga.org/resources/aiga-standard-form-of-agreement-for-design-services)。
- 法律/版权：[US Code §201](https://uscode.house.gov/us/usc/119-134/t17/s201/)、[US Code §204](https://uscode.house.gov/us/usc/t17/chapter2.html)、[Copyright Office Circular 42](https://www.copyright.gov/circs/circ42.pdf)、[Copyright FAQ](https://www.copyright.gov/help/faq/faq-general.html)、[California Legislative Information](https://leginfo.legislature.ca.gov/)、[PUBINFO download/readme](https://downloads.leginfo.legislature.ca.gov/pubinfo_Readme.pdf)。

待批准后进入开发前，需明确是否要将新两页挂在 `/contracts/`，以及法律审核由谁承担；该答案不影响本研究稿完整性。

---

## 10. 搜索需求数据层字段细节

统一最终表清单见第 4 节。此处补充搜索域字段关系和数据使用边界，不再另行定义共享来源表或采集批次表。搜索需求证据、职业/商业事实证据、法律规则证据分别存储；不能用 `source_type` 标签替代证据域隔离。

### 10.1 新增搜索需求表

| 表 | 关键字段/约束 | 关系及用途 |
|---|---|---|
| `pseo_source`（共享表，见第 4 节） | `domain=search`; provider, property, engine, terms, retrieval method | 连接器/来源属性登记；凭据仅存 Secret Manager，不入行数据。账号、地区与语言不可缺省 |
| `pseo_ingest_run`（共享表，见第 4 节） | source/version FK, `run_type=search`, request fingerprint, filters/version/status | 幂等采集批次；不重复创建 search 专用 run 表 |
| `search_evidence` | `source_version_id`, `ingest_run_id`, `external_row_key`, `observed_at`, `date_from/to`, `country/region`, `locale`, `device`, `search_type`, `query/page`, `metric_kind/value/unit`, `metric_context`, `payload_hash` | 仅搜索需求原始观察/估值。如 GSC clicks/impressions/CTR/position、Ads 月搜索估值/竞争、Trends 相对指数；保留来源、时间窗、地区、语言和 metric 语义，不把私密 query 原文公开 |
| `search_patterns` | `pattern_key` UNIQUE, `label`, `definition`, `intent_family`, `version`, `status` | 抽象可复用模式；不宣称有人实际搜索 |
| `search_terms` | `normalized_term`, `display_term`, `locale`, `country_code`, `intent_label`, `term_origin`, `status`; UNIQUE (`normalized_term`,`locale`,`country_code`) | 搜索词实体；来源如 GSC observed、Ads idea、Trends related、editorial seed；term 存在不代表有可靠 volume |
| `search_term_pattern` | `search_term_id`, `search_pattern_id`, `match_method`, `review_status` | term 与模式多对多；证据指针留在 `search_evidence`，不复制 |
| `demand_clusters` | `cluster_key` UNIQUE, `name`, `intent_family`, `cluster_method/version`, `market_scope`, `status`, `reviewed_at` | 聚合搜索意图；AI 聚类须审核批准 |
| `demand_cluster_terms` | `demand_cluster_id`, `search_term_id`, `membership_score`, `reason`, `review_status`, `valid_from/to` | term 到 cluster 的可审计映射 |
| `page_mapping` | `demand_cluster_id`, `content_release_id`, `mapping_role`, `rationale`, `status`, `reviewed_by/at`, `valid_from/to` | 需求簇映射到内容版本；字段表归属第 4 节统一清单 |

### 10.2 搜索证据与法律证据隔离

- 搜索域：`pseo_source(domain=search) → pseo_source_version → pseo_ingest_run → search_evidence → search_terms/patterns → demand_clusters → page_mapping`。搜索记录只用于需求强度、意图归类、页面对应与后续观察。
- 业务域：沿用职业、服务、交付物、业务风险、合同议题及独立 `pseo_business_evidence`。来源可以是 O*NET、NIST、协会公开教育资料或经许可的样本；每条事实需 `evidence_type=source_fact|editorial_inference`、来源定位、原文摘录最小化和审核状态。
- 法律域：复用 `pseo_source`, `pseo_source_version`, `pseo_ingest_run` 保存来源/版本/作业；法律证据和知识记录使用 `legal_rules`, `legal_evidence`, `pseo_rule_applicability`。法律 evidence 只能指向官方法规/判例/监管来源及版本。
- 数据库 FK 不允许 `search_evidence` 被 `legal_rules` 引用。页面需求映射可以读搜索域；页面事实可读业务域；页面法律门仅可读取已批准知识库快照。AI 合同生成服务输入不含搜索证据，法律字段仅限另行批准的 allowlist（本阶段为空）。
- Supabase RLS：公开角色只读 `published content_release` 和其公开业务事实；匿名用户无权访问所有搜索明细、授权信息、原始响应、法律审核意见和候选规则。汇总公开指标也必须显式批准；默认不公开搜索 query、量级和商业敏感账户数据。

### 10.3 搜索需求采集来源与事实状态

1. **Search Console（首方基线）**：OAuth readonly scope，用户须授权现有站点属性。导入 query/page/date/country/device/search type 与 metrics。接口最大单次行数 25,000，数据受 Search Console 自身限制且可能只给 top rows；报告 API 的日行上限、保留期和 quota 需随官方文档复核。它只代表 IndieLegalTerms 实际曝光/点击，不是全市场需求。
2. **Google Ads Keyword Planner/API（可选外部估值）**：候选 term 入批后，保存 network、geo target、language、历史窗口、API 版本和每月 metrics。历史 metrics 支持最多 10,000 个词一次请求，keyword planning API 约 1 request/second/CID，历史数据按月刷新；数据作为定向估值，不宣称精确搜索人数。没有广告账户访问时不写 metrics。
3. **Google Trends（辅助）**：UI 可手动研究；Google Trends API alpha 采用申请制，未获访问不能当作通用自动来源；Google Trends BigQuery 公共数据集可用于其提供的 Top/Rising queries，但不等于任意长尾关键词总量。Trends 指数是归一化相对值，低量词可能显示 0，保存 query/topic 类型、地区、日期、类别、property、comparison set、来源快照。
4. **Bing Webmaster（后续）**：采集自有已验证站点 Bing query 和页面表现，使用 REST；不把旧版 SOAP/POX 接口纳入新连接器。
5. **编辑种子**：首发前可登记候选词作为内容假设（如“web developer contract template”），`term_origin=editorial_seed`，`evidence_status=hypothesis`，不能添加虚构 metric、不能当成真实用户 query。待 GSC/Ads/Trends 回传后才可升级成 observed/estimated，并保留原始来源证据。

## 11. 修订：两个职业的结构化 MVP 全量样本

“完整”指首发两页需要的职业—服务—交付物—商业风险—合同议题图谱，不代表穷尽职业数据库。下列 `B-*` 事实映射均逐条连接 `pseo_business_evidence`；`I-*` 为依据事实产生的产品设计推断，必须显式标为建议/待协商项，不作为 O*NET 事实或法律要求。

### 11.1 来源与证据注册表

| Evidence ID | 来源/版本 | 精确出处与可支持事实 | 许可边界 |
|---|---|---|---|
| `B-ONET-WD-TASKS` | [O*NET OnLine: Web Developers](https://www.onetonline.org/link/details/15-1254.00), 页面标注 Updated 2026 | Tasks：写 supporting code；设计/建设/维护网站；备份网站文件；选择编程语言/工具；评估代码兼容性；开发支持数据库；按计划或修改后测试；执行网站更新。 | 数据页面/O*NET 31.0 数据库 CC BY 4.0 属性须署名、链接并注明映射改动；页面内容逐项检查第三方例外。仅用短事实摘要和 O*NET task locator。 |
| `B-ONET-WD-ACT` | [O*NET Web Developers Detailed Work Activities](https://www.onetonline.org/search/dwa/choose/15-1254.00) | Detailed Work Activities：requirements/specifications、性能测试、数据备份、数据库、security monitoring、client support、开发程序文档、网站维护程序、安全措施。 | 同上；这些 task 不是对每个 freelancer 的合同义务。 |
| `B-NIST-SSDF` | [NIST SP 800-218 v1.1](https://csrc.nist.gov/pubs/sp/800/218/final) (2022) | 官方指南建议将安全实践纳入 SDLC，目标包括减少软件漏洞及降低未发现/未修复漏洞的影响；只支持“安全与维护作为可讨论项目主题”，不提供合同责任结论。 | NIST 政府出版物；引用标题/版本/页面并链接。不得说 NIST 要求本类合同加入指定免责/赔偿条款。 |
| `B-ONET-PH-TASKS` | [O*NET OnLine: Photographers](https://www.onetonline.org/link/details/27-4021.00), 页面标注 Updated 2026 | Tasks/overview：确认项目目标、地点、设备；创作构图/灯光；拍摄人/商品/对象；传输、编辑、修饰、选择照片；摄影设备测试/维护；supplemental task 包含通过 stock agency 授权照片。 | O*NET 署名/CC BY 4.0 同上；supplemental task 与核心任务须保留区别。 |
| `B-ONET-PH-ACT` | [O*NET Photographer Detailed Work Activities](https://www.onetonline.org/search/dwa/choose/27-4021.00) | Detailed Work Activities：确定项目技术需求、与客户沟通需求、协调制作人员、维护文件、获取 copyrights/other legal permissions、准备影像文件。 | 同上；职业活动不能推导每项拍摄都必须有 release。 |
| `B-ASMP-LICENSING` | [ASMP Legal Jump-start, “Licensing Agreements”](https://www.asmp.org/wp-content/uploads/ASMP_Legal-Jump-start_2020-03.pdf), 2020 PDF | 公开教育资料讨论 licensed work 的 parties、licensed works、用途、territory、media/platforms、exclusivity、assignment/sublicensing、rights reservation；另讨论期限、修改及第三方侵权协作。 | 仅把主题抽象为业务字段；不抓取/保存/重现模板、全文或会员文件。来源内容可能有版权，公开发布只使用概念性字段并链接，不用原句做页面文案。 |
| `B-USCO-PHOTO` | [U.S. Copyright Office Circular 42](https://www.copyright.gov/circs/circ42.pdf), Copyright Registration of Photographs | 官方版权局说明照片作者/初始权利的一般规则及 work-made-for-hire 的有限例外；规则应回链 17 U.S.C. 并由律师确认适用事实。 | 政府解释出版物；不摘录大段；新站上线前法律审核。 |
| `L-USCODE-201` | U.S. Code, 17 U.S.C. §201 (official House site; current version at retrieval) | §201(a) 初始作者归属；(b) work made for hire；(d) 转让。 | 仅作为隔离的待审法律证据；本阶段不渲染到网页或生成器。 |
| `L-USCODE-204` | U.S. Code, 17 U.S.C. §204 (official House site; current version at retrieval) | §204(a) 转让所有权通常要求权利人/授权代理人签字的书面文件。 | 同上；不作具体交易法律意见。 |

这些搜索接口核验结论来自官方说明：GSC API 每次最多 25,000 行且不保证返回所有 query rows，配额按属性/用户/项目和查询资源成本控制；Keyword Planner 历史指标最多 10,000 个 term/request，支持位置/语言/网络过滤，数据按月刷新，API 有每客户速率限制；Trends alpha 需要申请，Trends 指数为归一化相对值且低量词可能显示 0。[GSC API](https://developers.google.com/webmaster-tools/v1/searchanalytics/query) · [GSC quota](https://developers.google.com/webmaster-tools/limits) · [Ads metrics](https://developers.google.com/google-ads/api/docs/keyword-planning/generate-historical-metrics) · [Ads quota](https://developers.google.com/google-ads/api/docs/best-practices/quotas) · [Trends alpha](https://developers.google.com/search/apis/trends) · [Trends methodology](https://support.google.com/trends/answer/4365533?hl=en)

### 11.2 Web Developer 数据图谱

职业记录：`web-developer` / O*NET SOC `15-1254.00` / taxonomy O*NET-SOC。基础职业内容引自 `B-ONET-WD-TASKS` 与 `B-ONET-WD-ACT`；不得混淆所有 Web Developers 和所有独立承包商。

| Service ID / 服务 | 交付物（deliverable） | 商业风险（risk，非法律判断） | 关联合同议题（clause topic） | 支持证据/状态 |
|---|---|---|---|---|
| `wd-new-build` 新站/网页应用开发 | 页面/应用实现、响应式界面、应用数据库或集成配置、支持代码 | “完工”标准不清；需求持续增加；第三方 API/托管费用和账号控制不清 | 功能范围与排除项；里程碑/验收测试；变更请求估价；托管/第三方服务依赖；客户提供内容/访问凭据责任 | 开发、代码、DB、requirements=`B-ONET-WD-TASKS`/`B-ONET-WD-ACT`；验收/变更/费用分配均为 `I-WD-01`，属于业务设计推断 |
| `wd-redesign` 网站重构/迁移 | 迁移后网站、内容/URL 映射、浏览器/设备兼容结果、上线清单 | 客户未提供资产/凭据延误；旧站功能或内容未列入；迁移失败/回滚责任不明 | 现状盘点与客户配合；迁移范围/明确不迁数据；上线窗口与回滚；验收浏览器/设备矩阵 | 更新/兼容性评估=`B-ONET-WD-TASKS`；映射/回滚/验收边界=`I-WD-02` |
| `wd-maintenance` 定期维护/更新 | 更新记录、备份快照、变更代码、测试/监控报告（约定时） | 没有明确响应时间/维护时段；备份恢复责任不清；漏洞/故障补救范围被视为无限 | 维护频率/响应时间；备份保留与恢复演练范围；安全更新/漏洞处理边界；超范围事件计费；服务终止/移交 | 网站维护、backup、testing、security monitoring=`B-ONET-WD-TASKS`/`B-ONET-WD-ACT`；SLA/补救边界=`I-WD-03`；安全实践方向=`B-NIST-SSDF` |
| `wd-performance` 性能优化 | 基准数据、性能调整实现、约定设备/测试条件下的复测结果 | 指标基线、测试环境、第三方托管影响不明确；结果保证超过开发者可控制范围 | 基线/测量方法；目标及例外；依赖项/客户配合；复测次数与后续维护 | 性能测试=`B-ONET-WD-ACT`；基准/例外/轮次=`I-WD-04` |
| `wd-integration` API/服务集成 | API 集成代码、配置说明、错误/边界测试、移交说明 | 第三方 API 变更/限流/停服；客户缺少第三方账号；密钥泄露风险 | 第三方服务前置条件/费用；凭据传递与保密；厂商变更/停服处理；仅约定范围的测试和支持 | 应用集成/数据库/安全活动=`B-ONET-WD-TASKS`/`B-ONET-WD-ACT`；厂商/密钥边界=`I-WD-05` |
| `wd-support` 上线后支持/故障排查 | 故障记录、修复提交、支持时数/报告 | 将一次性交付误认为无限期维护；复现资料/响应范围不清 | 保修窗口与缺陷定义；支持渠道/小时；新功能与缺陷区分；第三方故障排除；收费方式 | client support/troubleshooting=`B-ONET-WD-ACT`；保修/工时划分=`I-WD-06` |

Web Developer 业务风险的定义：由明确范围、验收方式、依赖、访问控制、测试和维护边界不清导致的项目协作风险。上表没有声称发生频率或行业统计，也没有法律结论。

### 11.3 Photographer 数据图谱

职业记录：`photographer` / O*NET SOC `27-4021.00` / taxonomy O*NET-SOC。基础职业内容引自 `B-ONET-PH-TASKS` 与 `B-ONET-PH-ACT`；许可议题的结构字段由 `B-ASMP-LICENSING` 提供主题线索，版权一般事实仅链接隔离法律模块。

| Service ID / 服务 | 交付物（deliverable） | 商业风险（risk，非法律判断） | 关联合同议题（clause topic） | 支持证据/状态 |
|---|---|---|---|---|
| `ph-commercial-product` 产品/商品拍摄 | 拍摄计划、约定数量/规格的精选图、修图后高/低分辨率文件（视项目约定） | 商品样品/布景/道具迟到或不符；图片数量、背景/角度和修图定义不明 | 商品与场景清单；拍摄时段/地点；精选数量；修图范围/轮次；客户审批和补拍规则 | 客户项目目标、设备/背景、选择/修图=`B-ONET-PH-TASKS`；具体交付规格与补拍规则=`I-PH-01` |
| `ph-portrait` 人像/团队肖像 | 拍摄时段、选片图库、约定处理的最终照片、交付链接 | 被摄人/团队排期、迟到、缺席；公开使用/内部使用目标未确定；姿势或选片预期不一致 | 被摄对象/人数；地点/时长；选片窗口；修图范围；未成年人/肖像授权责任按使用情形单独审查 | 拍人/群像与客户协商=`B-ONET-PH-TASKS`；排程/选片规则=`I-PH-02`；release 是否必要要根据用途与法域核查，非自动规则 |
| `ph-event` 活动摄影 | 活动时段覆盖、精选图片集、在线交付/档案（约定时） | 活动延时/临时流程变化；关键瞬间不可重拍；场馆/参与人访问或影像发布权限不清 | 覆盖时段与超时费；拍摄清单非保证捕获；客户/场地协调；交付时间；备份保存期 | 客户目标/地点/拍摄设备及照片选择/传输=`B-ONET-PH-TASKS`；延时/shot list/档案期限=`I-PH-03` |
| `ph-editorial-location` 外景/编辑/品牌拍摄 | 地点/设备计划、精选图、后期修图文件 | 天气/光照/地点访问/许可变化；时间窗口变化；安全或设备限制 | 地点与许可由哪方取得；天气改期条件；必要设备/团队；不可控条件；改期与取消费用 | O*NET 明列 location/equipment/light composition=`B-ONET-PH-TASKS`；天气/场地边界=`I-PH-04` |
| `ph-image-licensing` 图片授权（可与各拍摄服务组合） | 被许可图片清单、约定媒体/用途及授权范围的说明 | 客户误将交付文件等同于无限用途；授权对象/地域/期限/独占性/转授权不清；图片被修改或转交第三方 | 授权作品识别；允许用途/媒介/平台；地域/期限；独占性；assignment/sublicensing；修改；权利保留；第三方侵权通知/协作 | Stock agency licensing task=`B-ONET-PH-TASKS`; 授权维度字段=`B-ASMP-LICENSING`（只抽字段不抄文案）；法律总结 `L-USCODE-201/204` 与 `B-USCO-PHOTO` 仅在审核后使用 |
| `ph-postproduction` 选片/后期/档案 | 选片集、修图/调色成片、导出规格、按约定交付/保存 | “修图”边界与风格不清；源 RAW/未选照片是否交付不清；备份与下载期限不清 | 文件格式/尺寸/色彩空间；包含的编辑次数；RAW/未选片是否排除；交付和下载期限；档案保留/恢复 | 编辑、增强、选择、传输/归档=`B-ONET-PH-TASKS`；格式/RAW/保留期=`I-PH-05` |

摄影商业风险定义：由拍摄条件、人员/地点协调、编辑交付规格、使用范围或文件管理约定不清导致的项目协作风险。上表不声称常见率、不假设客户获得 copyright、也不把 model/property release 作为所有拍摄都必需的合同条款。

### 11.4 内容源证据的逐项映射规则

为避免大表同一字段需要堆叠长引文，正式 seed 记录采用以下可审计连接形式（每个业务节点都引用对应 evidence ID；`inference` 不可在 UI 标为官方事实）：

```json
{
  "occupation": {"id":"web-developer","soc_code":"15-1254.00","evidence":["B-ONET-WD-TASKS","B-ONET-WD-ACT"]},
  "services": [
    {"id":"wd-new-build","evidence":["B-ONET-WD-TASKS"],"mapping_type":"source_fact_plus_editorial_grouping"},
    {"id":"wd-maintenance","evidence":["B-ONET-WD-TASKS","B-ONET-WD-ACT"],"mapping_type":"source_fact_plus_editorial_grouping"}
  ],
  "deliverables": [
    {"id":"wd-source-code","evidence":["B-ONET-WD-TASKS"],"mapping_type":"source_fact"},
    {"id":"wd-acceptance-checklist","evidence":["B-ONET-WD-TASKS"],"mapping_type":"editorial_inference","display_label":"Suggested project checkpoint"}
  ],
  "risk_topics": [
    {"id":"wd-unclear-acceptance","evidence":["B-ONET-WD-TASKS"],"mapping_type":"editorial_inference","claim":"Implementation/test tasks suggest scope and acceptance criteria are useful contract discussion topics; no prevalence claim."}
  ],
  "legal_evidence": [],
  "search_evidence": []
}
```

Photographer 的各行分别以 `B-ONET-PH-TASKS`、`B-ONET-PH-ACT` 和 `B-ASMP-LICENSING` 关联；图片版权法律断言如进入正式内容，只引用 `L-USCODE-201`/`L-USCODE-204`/`B-USCO-PHOTO` 且必须满足法务批准条件。`pseo_business_evidence` 的 `source_locator` 应保存页区标题、task 文本/任务类别、PDF 页码（ASMP 为第 16–19 页相关主题），`quote_excerpt` 仅存内部审核所需的最短片段或摘要，且按来源许可控制保存。

## 12. 搜索词、需求簇和页面映射演示（无伪造指标）

下表中的搜索词是首批待验证的 `editorial_seed`，不是声称 GSC/Ads 已观察到的 query。其词形本身只用来说明数据关系；没有 `search_evidence` 就无 volume/CTR/趋势字段。发布依据仍然由对应业务证据支撑。

| Search pattern | Search term（假设词） | Demand cluster（候选意图） | Page mapping 演示 | 此时证据状态 |
|---|---|---|---|---|
| `profession + contract template` | `web developer contract template` | `webdev-agreement-template` / 寻找可定制的开发服务协议与范围清单 | Primary → `web-developer-contract-template` | `editorial_seed`, 未观测；不记录搜索量 |
| `profession + freelance contract` | `freelance web developer agreement` | `webdev-agreement-template` | Supporting → 同一 Web Developer 页 | `editorial_seed`, 待 Search Console/Ads 验证 |
| `profession + contract template` | `photographer contract template` | `photography-agreement-and-usage` / 寻找拍摄范围、交付和图片用途授权框架 | Primary → `photographer-contract-template` | `editorial_seed`, 未观测；不记录搜索量 |
| `profession + service + agreement` | `commercial photography agreement` | `photography-agreement-and-usage` | Supporting → Photographer 页的商业拍摄服务分区 | `editorial_seed`, 待验证 |
| `deliverable/use + contract clause` | `photography usage license agreement` | `photography-agreement-and-usage` | Supporting → Photographer 页的授权议题模块 | `editorial_seed`, 不推导法律效力 |

实际导入后，如 GSC 出现某页 query，则 search evidence 记录 `provider=gsc`, property, date range, query, page, country, device, clicks/impressions/CTR/position；如 Keyword Planner 返回某 term 指标，则另存 `provider=google_ads`、location/language/network 和 month window。二者都可以加强或否定页面映射，但不会改变职业/法律事实记录。搜索行为显示需求大不代表可以扩写不相关内容；页面映射必须同时满足“意图匹配”和“有足够事实/产品内容可答”。

## 13. 同一模型产出两页实质差异演示

两个页面均消费相同的数据关系：`occupation → services → service_deliverables → service_risks → occupation_clause_topics`，再分别 join 经审核的 search `page_mapping`。差异来自真实服务图谱，不靠把同一套段落替换职业名：

| 页面模块 | Web Developer 页的数据驱动结果 | Photographer 页的数据驱动结果 |
|---|---|---|
| 页面核心问题 | 网站/应用做什么、谁提供账号与第三方服务、如何测试验收、上线后维护到哪一步 | 拍什么/在哪拍/拍多久、交付多少和何种图片、如何选片修图、客户可以买到什么用途范围 |
| 服务选择器 | New build / redesign-migration / maintenance / performance / integration / support | Product / portrait / event / location-editorial / image licensing / post-production |
| 代表交付物 | 运行中的网站/应用、代码/数据库集成、测试记录、备份/上线清单 | 选定影像、修图导出、拍摄计划、交付文件、图片授权范围记录 |
| 主要业务风险呈现 | 验收定义、变更膨胀、第三方 API 与托管、上线回滚、维护/SLA 范围 | 拍摄日/地点/对象协调、补拍条件、编辑轮次/RAW、使用地域/媒体/期限/独占与转授权 |
| 合同议题模块 | Scope → dependencies/access → testing/acceptance → change control → maintenance/security/support | Brief/shoot logistics → selection/editing/delivery → usage/license dimensions → releases only when situation calls for review |
| 法律区块 | 本阶段关闭；未有已批准规则 | 本阶段关闭；版权规则不进入公开页面，合同生成器也不消费 |
| 内容生成/重复保护 | 服务/交付物具有明显技术验收与持续支持属性；页面最小信息集独有 | 授权边界与影像交付、现场制作属性构成不同模块；页面最小信息集独有 |

如果同一 occupation 下面的 service cluster 没有独立需求映射、证据和可用功能，不单独生成 URL；作为主职业页的一部分呈现。两个 pSEO 页面只在未来实现时增加，不重命名或改写任何现有 URL。

## 14. 本轮边界与审核交付清单

- 已按要求将两个职业的业务图谱、搜索需求模型和法律模块设计补入本稿；州级法律页面不进入首批范围。
- 法律知识库与页面法律审核门为两个独立流程，通过页面 claim 到已批准 rule/source version 的依赖关系连接。当前 `approved` 法律规则数为 0；两页和 AI 合同生成器的法条输入 allowlist 为空。即便有官方来源法律证据样本，也仅是知识候选，不能公开或生成合同。
- 搜索 term 示例均显式标记为未验证假设；目前没有调用用户 Search Console / Google Ads 账户，故不声称有真实市场量级。
- 仍未执行数据库迁移或写 Supabase；未修改代码、路由、既有 URL、Sitemap、生产环境。
- 请求审核的具体交付：第 4 节统一最终 Schema 与双重法律审核机制；第 10 节搜索需求数据域细节；第 11 节职业业务种子图谱及逐项 evidence IDs；第 12 节假设词→需求簇→页面映射示例；第 13 节同模型两页面的内容差异演示。
