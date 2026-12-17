import type { Openness, Text, ToolRow } from "./guidance-data"

// Reference pages: DevOps/SRE, security and software engineering (updated 2026-12-18).
// Add open-source tools only if their repos are not archived and have commits in the last 90 days.
// Owners use the GitHub profile name or the organization behind the repo. For closed products, use the company.
// Prefer maintainer documentation, standards and original work for term links.
// Covers foundations, essential tools, current practice and recent AI developments.

export type TermRow = { name: string; url?: string; note: Text }
export type TermGroup = { id: string; label: Text; rows: readonly TermRow[] }
export type ToolPart = { id: string; label: Text; note?: Text; tools: readonly ToolRow[] }
// A tool group contains either its own tools or named parts of the same stage or topic.
export type ToolGroup = { id: string; label: Text; note?: Text } & ({ tools: readonly ToolRow[] } | { parts: readonly ToolPart[] })
export const groupTools = (group: ToolGroup) => "parts" in group ? group.parts.flatMap((part) => part.tools) : group.tools
export type RefSection =
  | { kind: "terms"; id: string; title: Text; note?: Text; groups: readonly TermGroup[] }
  | { kind: "tools"; id: string; title: Text; note?: Text; groups: readonly ToolGroup[] }
export type RefPageId = "devops" | "security" | "engineering"
// rail: the section whose groups form a numbered sequence at the top of the page; without it the
// page opens with an unnumbered map of its sections, because they are not steps.
export type RefPage = { id: RefPageId; rail?: { section: string }; mapLabel: Text; sections: readonly RefSection[] }

const term = (name: string, url: string | undefined, en: string, zh: string): TermRow => ({ name, url, note: [en, zh] })
const tool = (name: string, owner: string, url: string, openness: Openness, en: string, zh: string): ToolRow => ({ name, owner, url, openness, note: [en, zh] })

export const DEVOPS_PAGE: RefPage = {
  id: "devops",
  rail: { section: "tools" },
  mapLabel: ["Page sections", "本頁段落"],
  sections: [
    { kind: "terms", id: "terms", title: ["Core concepts", "核心觀念"], groups: [
      { id: "reliability", label: ["Reliability (SRE)", "可靠性（SRE）"], rows: [
        term("SLI / SLO / SLA", "https://sre.google/sre-book/service-level-objectives/", "SLI is the measurement, SLO the internal target, SLA the contract with customers", "SLI 是量測值，SLO 是內部目標，SLA 是對客戶的合約承諾"),
        term("Error budget", "https://sre.google/workbook/error-budget-policy/", "The failure an SLO allows; alert on how fast it burns, and once spent, reliability work comes before new features", "SLO 允許的失敗額度；依消耗速度告警，用完就先修穩定性，暫停上新功能"),
        term("Golden signals", "https://sre.google/sre-book/monitoring-distributed-systems/", "Latency, traffic, errors and saturation: the four basic service metrics", "延遲、流量、錯誤、飽和度：服務監控的四個基本指標"),
        term("Toil", "https://sre.google/sre-book/eliminating-toil/", "Manual, repetitive work a script could do; SRE keeps it under half the time", "重複、手動、可以自動化的維運工作；SRE 要壓在一半時間以下"),
        term("Runbook", "https://sre.google/sre-book/being-on-call/", "Step-by-step instructions for handling a known alert, so on-call does not improvise", "已知告警的處理步驟，值班時照做不必臨場發揮"),
        term("Incident Command", "https://sre.google/resources/practices-and-processes/incident-management-guide/", "Assign clear roles for incident command, response and communications", "事故發生時，明確分配指揮、處置與通報的角色"),
        term("Blameless postmortem", "https://sre.google/sre-book/postmortem-culture/", "After an incident, fix the system and process instead of blaming a person", "事故後檢討系統與流程，不追究個人"),
        term("Chaos engineering", "https://principlesofchaos.org/", "Inject failures on purpose to prove the system survives them", "刻意注入故障，證明系統撐得住"),
        term("Service mesh", "https://istio.io/latest/about/service-mesh/", "A proxy layer that adds mTLS, retries and telemetry between services without code changes", "在服務之間加一層代理，補上 mTLS、重試與觀測，不用改程式"),
        term("RTO / RPO", "https://learn.microsoft.com/en-us/azure/well-architected/reliability/disaster-recovery", "RTO is the longest acceptable outage. RPO is the acceptable window of data loss, such as the last 15 minutes.", "RTO 是可接受的最長中斷時間。RPO 是可接受的資料遺失時間範圍，例如最多遺失最近 15 分鐘的資料。"),
        term("Autoscaling", "https://kubernetes.io/docs/concepts/workloads/autoscaling/", "HPA adjusts the number of replicas. VPA adjusts CPU and memory requests. Scaling can also follow events or add nodes.", "自動擴縮：HPA 調整副本數，VPA 調整 CPU 與記憶體的資源請求量。也可依事件擴縮，或增減節點。"),
        term("Overload handling and capacity planning", "https://sre.google/sre-book/addressing-cascading-failures/", "Plan capacity for demand peaks. Under overload, shed excess requests or serve simpler responses to prevent cascading failures.", "過載處理與容量規劃：為尖峰需求預留容量。過載時拒絕部分請求或簡化回應，避免連鎖故障。"),
        term("High availability and disaster recovery (HA / DR)", "https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html", "Use multiple availability zones for local outages and cross-region failover for regional outages. Active-active sites both serve traffic. Active-passive uses a standby that can be cold, warm or hot.", "高可用與災難復原：以多可用區因應局部中斷，區域故障時可跨區切換。雙活站點同時承接流量，主備模式可採冷備、暖備或熱備。"),
      ] },
      { id: "delivery", label: ["Delivery", "交付"], rows: [
        term("CI/CD", "https://martinfowler.com/bliki/ContinuousDelivery.html", "Continuous integration merges and verifies changes often. Continuous delivery keeps software ready to release. Continuous deployment sends passing changes to production automatically.", "持續整合會頻繁合併與自動驗證變更。持續交付讓軟體隨時可發布。持續部署會將通過驗證的變更自動部署到正式環境。"),
        term("DORA metrics", "https://dora.dev/insights/dora-metrics-history/", "Change lead time, deployment frequency, failed deployment recovery time, change fail rate and deployment rework rate", "變更前置時間、部署頻率、部署失敗復原時間、變更失敗率、部署重工率"),
        term("Infrastructure as Code", "https://martinfowler.com/bliki/InfrastructureAsCode.html", "Servers and networks defined in code: versioned, reviewed, rebuilt on demand", "用程式碼定義伺服器與網路，可版本控管、審查與重建"),
        term("Immutable infrastructure and configuration drift", "https://martinfowler.com/bliki/ImmutableServer.html", "Build a new image and replace running instances to keep their configuration from drifting away from the intended state.", "不可變基礎設施與組態漂移：重建映像並替換執行中的實例，避免實際組態逐漸偏離預期。"),
        term("OCI image specification", "https://github.com/opencontainers/image-spec", "The open standard for container image manifests, config and layers that lets build tools, registries and runtimes interoperate", "容器映像 manifest、設定與檔案層的開放標準，讓建置工具、映像倉庫與執行環境互通"),
        term("Twelve-Factor App", "https://12factor.net/", "Cloud app practices for build and runtime, environment configuration, stateless processes and deployment", "雲端應用的實務，涵蓋建置與執行、環境設定、無狀態程序及部署"),
        term("GitOps", "https://opengitops.dev/", "Git holds the desired state; an agent keeps the environment in sync with it", "以 Git 為唯一事實來源，工具自動把環境同步成 repo 宣告的狀態"),
        term("Kubernetes Operator pattern", "https://kubernetes.io/docs/concepts/extend-kubernetes/operator/", "Custom resources plus a control loop that encode operational knowledge as code", "以自訂資源加控制迴圈，把維運知識寫成程式"),
        term("Canary / blue-green", "https://martinfowler.com/bliki/CanaryRelease.html", "Give the new version a little traffic or a spare environment, then switch over", "新版先給少量流量或備用環境，確認沒問題再全面切換"),
        term("Feature flags", "https://martinfowler.com/articles/feature-toggles.html", "Switches that turn features on without a deploy, separating deploy from release; OpenFeature is the vendor-neutral API", "用開關啟用功能，將部署與功能發布分開；OpenFeature 是供應商中立的開關 API"),
        term("Platform engineering", "https://tag-app-delivery.cncf.io/whitepapers/platforms/", "Build internal platforms for self-service. Backstage is a framework for the developer portal.", "打造內部平台，讓開發者自助取用服務。Backstage 是開發者入口網站框架。"),
        term("MLOps / LLMOps", "https://ml-ops.org/", "CI/CD, monitoring and versioning applied to models and prompts", "把 CI/CD、監控與版本管理用在模型與提示詞上"),
        term("FinOps", "https://www.finops.org/framework/technology-categories/ai/", "Manage technology costs and value. For AI, compare model and GPU choices by cost per inference.", "管理技術成本與效益。AI 可用單次推論成本比較模型與 GPU 選項。"),
      ] },
      { id: "routing", label: ["Traffic routing", "流量路由"], rows: [
        term("Kubernetes health probes", "https://kubernetes.io/docs/concepts/workloads/pods/probes/", "Readiness controls traffic, liveness checks when to restart a container, and startup gives slow apps time to start before the other probes run.", "readiness 決定是否接收流量，liveness 判斷是否重啟容器，startup 讓啟動較慢的應用有時間初始化，再執行其他探針。"),
        term("Kubernetes Gateway API", "https://gateway-api.sigs.k8s.io/guides/getting-started/migrating-from-ingress/", "Standard Kubernetes resources for gateways and routes. After ingress-nginx retired in March 2026, one migration path is to adopt a Gateway API controller and convert Ingress rules. The Inference Extension routes requests to model replicas by queue depth and KV cache.", "以 Kubernetes 標準資源定義閘道與路由。ingress-nginx 於 2026 年 3 月退役後，可改用 Gateway API 控制器並轉換 Ingress 規則。Inference Extension 可依佇列深度與 KV 快取把請求分到模型副本。"),
      ] },
      { id: "observability", label: ["Observability", "可觀測性"], rows: [
        term("Logs / metrics / traces", "https://opentelemetry.io/docs/concepts/signals/", "Three telemetry signals: event logs, numerical measurements over time, and request paths across services", "三種遙測訊號：事件日誌、數值時序、請求跨服務的路徑"),
        term("OpenTelemetry", "https://opentelemetry.io/", "CNCF telemetry standards and SDKs. Export to backends that support OTLP or have an exporter. Includes a profiles signal (alpha) and GenAI conventions for model, token and tool-call fields.", "CNCF 的遙測標準與 SDK。可匯出至支援 OTLP 或已有匯出器的後端。另有效能剖析訊號（Alpha）與 GenAI 規約，定義模型、token 與工具呼叫欄位。"),
        term("eBPF", "https://ebpf.io/", "Safe programs inside the Linux kernel: observe and secure traffic without changing apps", "在 Linux 核心安全執行小程式，不改應用就能觀測與管控網路"),
        term("USE method", "https://www.brendangregg.com/usemethod.html", "For every resource, check utilization, saturation and errors to find bottlenecks", "每個資源看使用率、飽和度、錯誤，快速找效能瓶頸"),
      ] },
    ] },
    { kind: "tools", id: "tools", title: ["Delivery and operations", "交付與維運"], note: ["Provision infrastructure, run CI, store artifacts, deploy, route traffic, release features, observe, and respond to and recover from incidents. Set up routing and telemetry before ramping up traffic, and make backups and restore drills routine.", "依序佈建基礎設施、執行 CI、儲存成品、部署、接入流量、發布功能、持續觀測，以及事故應變與復原。放量前備妥路由與遙測，平時定期備份並演練還原。"], groups: [
      { id: "iac", label: ["Provision infrastructure", "基礎設施佈建"], tools: [
        tool("Terraform", "HashiCorp", "https://github.com/hashicorp/terraform", "partial", "The most widely used IaC tool; Business Source License since 2023. OpenTofu is the open fork with the same commands.", "最普及的 IaC 工具；2023 年起改採 BSL 授權。OpenTofu 是指令相容的開源分支。"),
        tool("Ansible", "Ansible", "https://github.com/ansible/ansible", "open", "Agentless configuration and automation over SSH", "免安裝代理、透過 SSH 的設定管理與自動化"),
        tool("Pulumi", "Pulumi", "https://github.com/pulumi/pulumi", "open", "IaC in general-purpose languages such as TypeScript, Python and Go", "用 TypeScript、Python、Go 等一般語言寫 IaC"),
        tool("Crossplane", "Crossplane", "https://github.com/crossplane/crossplane", "open", "Manage cloud resources as Kubernetes objects", "把雲端資源當成 Kubernetes 物件管理"),
      ] },
      { id: "ci", label: ["Build, test and review (CI)", "建置、測試與審查（CI）"], parts: [
          { id: "pipelines", label: ["Pipelines", "流水線"], tools: [
            tool("GitHub Actions", "GitHub", "https://docs.github.com/actions", "closed", "CI/CD built into GitHub; free for public repos", "GitHub 內建 CI/CD；公開 repo 免費"),
            tool("GitLab CI/CD", "GitLab", "https://docs.gitlab.com/ci/", "partial", "Built into GitLab; the community edition is open, advanced features are paid", "GitLab 內建；社群版開源，進階功能需付費"),
            tool("Jenkins", "Jenkins", "https://github.com/jenkinsci/jenkins", "open", "Long-standing self-hosted CI server with the largest plugin ecosystem", "老牌自架 CI 伺服器，外掛生態最大"),
          ] },
          { id: "aireview", label: ["AI review", "AI 審查"], tools: [
            tool("CodeRabbit", "CodeRabbit", "https://www.coderabbit.ai", "closed", "AI review comments on every pull request", "每個 PR 自動附上 AI 審查意見"),
            tool("Claude Code GitHub Actions", "Anthropic", "https://github.com/anthropics/claude-code-action", "open", "Runs Claude Code in a workflow to review PRs or implement issues", "在 workflow 裡跑 Claude Code，審 PR 或直接實作 issue"),
            tool("GitHub Copilot code review", "GitHub", "https://github.com/features/copilot", "closed", "Copilot as a reviewer on pull requests", "在 PR 上指定 Copilot 當審查者"),
          ] },
      ] },
      { id: "registry", label: ["Artifact storage", "成品儲存"], tools: [
        tool("Docker Hub", "Docker", "https://hub.docker.com", "closed", "The default public registry for container images", "容器映像的預設公開倉庫"),
        tool("Harbor", "Harbor", "https://github.com/goharbor/harbor", "open", "Self-hosted registry that scans artifacts, stores Cosign signatures and supports deployment verification policies", "可自架的成品倉庫，支援弱點掃描、儲存 Cosign 簽章，以及設定部署驗證政策"),
        tool("JFrog Artifactory", "JFrog", "https://jfrog.com/artifactory/", "closed", "Enterprise store for every package type: images, npm, Maven, PyPI", "企業級套件倉庫：映像、npm、Maven、PyPI 都能放"),
        tool("Hugging Face Hub", "Hugging Face", "https://huggingface.co/docs/hub", "closed", "Where models and datasets are published and versioned", "模型與資料集的發布與版本管理處"),
        tool("MLflow", "MLflow", "https://github.com/mlflow/mlflow", "open", "Experiment tracking and a model registry for MLOps", "MLOps 的實驗追蹤與模型倉庫"),
      ] },
      { id: "deploy", label: ["Deploy (CD / GitOps)", "部署（CD／GitOps）"], note: ["Delivery tools deploy to container platforms, clouds or managed services.", "以交付工具部署到容器平台、雲端或託管服務。"], parts: [
          { id: "gitops", label: ["GitOps and progressive delivery", "GitOps 與漸進式交付"], tools: [
            tool("Argo CD", "Argo Project", "https://github.com/argoproj/argo-cd", "open", "GitOps continuous delivery for Kubernetes", "Kubernetes 的 GitOps 持續部署"),
            tool("Flux", "Flux CD project", "https://github.com/fluxcd/flux2", "open", "GitOps for Kubernetes, the other CNCF-graduated choice beside Argo CD", "Kubernetes 的 GitOps，與 Argo CD 並列的 CNCF 畢業專案"),
            tool("Argo Rollouts", "Argo Project", "https://github.com/argoproj/argo-rollouts", "open", "Canary and blue-green deployments on Kubernetes. Routes traffic and uses metrics to promote releases.", "在 Kubernetes 上做金絲雀與藍綠部署，可分流並依指標推進新版。"),
          ] },
          { id: "containers", label: ["Containers and orchestration", "容器與編排"], tools: [
            tool("Docker", "Docker", "https://www.docker.com", "partial", "The standard container tool. The Moby engine is open; Docker Desktop is paid for larger companies.", "容器標準工具。Moby 引擎開源，Docker Desktop 大型企業需付費。"),
            tool("Kubernetes", "Kubernetes", "https://github.com/kubernetes/kubernetes", "open", "The de facto standard for running containers across machines; a PodDisruptionBudget limits how many pods a drain or upgrade takes down at once", "跨機器執行容器的事實標準；PodDisruptionBudget 限制排空或升級時同時停掉的 Pod 數"),
            tool("KEDA", "KEDA", "https://github.com/kedacore/keda", "open", "Scales Kubernetes workloads based on events such as messages waiting in a queue.", "依佇列待處理訊息等事件擴縮 Kubernetes 工作負載。"),
            tool("Karpenter", "Kubernetes SIGs", "https://github.com/kubernetes-sigs/karpenter", "open", "Provisions nodes for Kubernetes Pods that cannot be scheduled on existing nodes.", "當 Kubernetes Pod 無法排到現有節點時，自動佈建節點。"),
            tool("Helm", "The Helm Project", "https://github.com/helm/helm", "open", "Package manager for Kubernetes: ship apps as charts", "Kubernetes 的套件管理，用 chart 打包部署"),
            tool("Kustomize", "Kubernetes SIGs", "https://github.com/kubernetes-sigs/kustomize", "open", "Template-free overlays for Kubernetes manifests, built into kubectl", "無範本的 Kubernetes 設定疊層，kubectl 內建"),
            tool("Podman", "podman-container-tools", "https://github.com/podman-container-tools/podman", "open", "Daemonless, rootless alternative to Docker", "免 daemon、可 rootless 的 Docker 替代品"),
            tool("Istio", "Istio", "https://github.com/istio/istio", "open", "Service mesh: mTLS, retries, traffic splitting and telemetry between services, without code changes", "服務網格：服務之間的 mTLS、重試、流量切分與觀測，不用改程式"),
            tool("Cilium", "Cilium", "https://github.com/cilium/cilium", "open", "eBPF networking, security and observability for Kubernetes", "以 eBPF 做 Kubernetes 的網路、安全與觀測"),
            tool("OpenShift", "OpenShift", "https://www.redhat.com/en/technologies/cloud-computing/openshift", "partial", "Red Hat's enterprise Kubernetes; OKD is the open edition", "Red Hat 的企業版 Kubernetes；OKD 是開源版"),
            tool("cert-manager", "cert-manager", "https://github.com/cert-manager/cert-manager", "open", "Automatically issues and renews TLS certificates on Kubernetes", "在 Kubernetes 上自動簽發與續期 TLS 憑證"),
          ] },
          { id: "model-serving", label: ["Model inference serving", "模型推論服務"], tools: [
            tool("KServe", "KServe", "https://github.com/kserve/kserve", "open", "Kubernetes platform for serving ML models and LLMs with autoscaling", "在 Kubernetes 上提供 ML 模型與 LLM 服務，支援自動擴縮"),
            tool("vLLM", "vLLM", "https://github.com/vllm-project/vllm", "open", "High-throughput LLM inference engine with continuous batching and paged KV cache; KServe runs on it", "高吞吐 LLM 推論引擎，支援連續批次與分頁 KV 快取；KServe 也用它"),
          ] },
          { id: "hyperscale", label: ["Hyperscale clouds", "大型雲端"], note: ["The widest range of services and the most complex pricing; the default for enterprises and large systems", "服務最齊全、計價也最複雜，企業與大型系統的首選"], tools: [
            tool("AWS", "Amazon", "https://aws.amazon.com", "closed", "The largest cloud. Managed Kubernetes: EKS; serverless: Lambda.", "市佔最大的雲端。託管 Kubernetes：EKS；Serverless：Lambda。"),
            tool("Microsoft Azure", "Microsoft", "https://azure.microsoft.com", "closed", "Second-largest cloud, strong with Microsoft 365 and Entra ID. Managed Kubernetes: AKS.", "第二大雲端，與 Microsoft 365、Entra ID 整合緊密。託管 Kubernetes：AKS。"),
            tool("Google Cloud", "Google", "https://cloud.google.com", "closed", "Third-largest cloud, strong in data and AI. Managed Kubernetes: GKE; containers: Cloud Run.", "第三大雲端，資料與 AI 見長。託管 Kubernetes：GKE；容器服務：Cloud Run。"),
            tool("Alibaba Cloud", "Alibaba", "https://www.alibabacloud.com", "closed", "China's largest cloud and the broadest in Asia", "中國最大的雲端，亞洲布局最廣"),
          ] },
          { id: "devcloud", label: ["Developer clouds", "開發者雲端"], note: ["Simple, low-cost VMs where you run the OS and Docker yourself; common for small teams that self-host", "主打便宜好懂的虛擬機，系統與 Docker 自己裝，小團隊自架常用"], tools: [
            tool("DigitalOcean", "DigitalOcean", "https://www.digitalocean.com", "closed", "Droplet VMs with flat pricing, plus managed databases and Kubernetes; the simplest console", "Droplet 虛擬機固定月費，另有託管資料庫與 Kubernetes；介面最簡單"),
            tool("Hetzner", "Hetzner", "https://www.hetzner.com/cloud", "closed", "German provider with some of the lowest prices for VMs and dedicated servers", "德國廠商，虛擬機與獨立主機的價格幾乎最低"),
          ] },
          { id: "paas", label: ["App hosting platforms", "應用部署平台"], note: ["Managed hosting for front ends and containerized services.", "託管前端與容器化服務。"], tools: [
            tool("Vercel", "Vercel", "https://vercel.com", "closed", "Push to Git to deploy front ends and serverless functions, with a preview URL per PR; maker of Next.js", "推 Git 就部署前端與 serverless 函式，每個 PR 有預覽網址；Next.js 原廠"),
            tool("Fly.io", "Fly.io", "https://fly.io", "closed", "Runs containers in regions worldwide, close to users", "把容器部署到全球多個區域，靠近使用者執行"),
          ] },
          { id: "gpu", label: ["GPU clouds", "GPU 雲"], note: ["Rent GPUs by the hour to train or serve models", "按小時租 GPU，訓練或部署模型"], tools: [
            tool("CoreWeave", "CoreWeave", "https://www.coreweave.com", "closed", "Large GPU cloud built for AI training and inference", "為 AI 訓練與推論打造的大型 GPU 雲"),
            tool("RunPod", "RunPod", "https://www.runpod.io", "closed", "Low-cost GPU pods and serverless endpoints", "便宜的 GPU 主機與 serverless 端點"),
            tool("Modal", "Modal", "https://modal.com", "closed", "Run Python functions on GPUs without managing machines", "不管機器，直接把 Python 函式丟到 GPU 上跑"),
          ] },
      ] },
      { id: "traffic", label: ["Traffic entry", "流量入口"], note: ["Requests pass the edge network first, then a proxy or gateway in front of your services", "請求先經過邊緣網路，再經過服務前面的代理或閘道"], parts: [
          { id: "edge", label: ["Edge network and protection", "邊緣網路與防護"], note: ["Global networks that sit in front of your servers: CDN, DNS, DDoS protection and WAF", "擋在你的伺服器前面的全球網路：CDN、DNS、DDoS 防護與 WAF"], tools: [
            tool("Cloudflare", "Cloudflare", "https://www.cloudflare.com", "closed", "CDN, DNS, DDoS protection and WAF in front of any cloud, with a generous free plan. Tunnel exposes a self-hosted server without opening ports; Workers hosts front ends and runs code at the edge; AI Gateway caches, rate-limits and logs LLM calls.", "擋在任何雲端前面的 CDN、DNS、DDoS 防護與 WAF，免費方案大方。Tunnel 讓自架主機不開連接埠就能對外；Workers 可部署前端並在邊緣執行程式；AI Gateway 為 LLM 呼叫做快取、限流與日誌。"),
            tool("Akamai", "Akamai", "https://www.akamai.com", "closed", "The original CDN, now centred on security: WAF, bot management and DDoS protection for large enterprises", "最早的 CDN 廠商，現在以資安為主：大企業的 WAF、機器人防護與 DDoS 防護"),
            tool("Fastly", "Fastly", "https://www.fastly.com", "closed", "Programmable CDN with instant cache purges and WebAssembly code at the edge", "可程式化的 CDN，快取即時清除，可在邊緣跑 WebAssembly"),
          ] },
          { id: "proxy", label: ["Reverse proxies and load balancers", "反向代理與負載平衡"], note: ["Route traffic, balance load and terminate TLS.", "在服務前端分流、平衡負載與處理 TLS。"], tools: [
            tool("Nginx", "nginx", "https://github.com/nginx/nginx", "open", "The most widely deployed web server and reverse proxy", "部署最廣的網頁伺服器與反向代理"),
            tool("HAProxy", "HAProxy", "https://github.com/haproxy/haproxy", "open", "High-performance TCP and HTTP load balancer", "高效能的 TCP、HTTP 負載平衡器"),
            tool("Envoy", "Envoy Proxy - CNCF", "https://github.com/envoyproxy/envoy", "open", "Proxy behind API gateways and service meshes; Istio's data plane. Envoy Gateway implements Kubernetes Gateway API with it.", "API 閘道與服務網格底層的代理，Istio 的資料平面。Envoy Gateway 以它實作 Kubernetes Gateway API。"),
            tool("Kong Gateway", "Kong", "https://github.com/Kong/kong", "open", "API gateway on Nginx: auth, rate limits and plugins; its AI Proxy plugin routes LLM calls", "建立在 Nginx 上的 API 閘道：驗證、限流與外掛；AI Proxy 外掛可分流 LLM 呼叫"),
          ] },
          { id: "aigateway", label: ["AI gateways", "AI 閘道"], note: ["Route LLM requests across providers or self-hosted model replicas", "將 LLM 請求分流至不同供應商或自架模型副本"], tools: [
            tool("LiteLLM", "Berri AI", "https://github.com/BerriAI/litellm", "partial", "Open proxy that puts 100+ model APIs behind one OpenAI-style API", "開源代理，把上百種模型 API 統一成 OpenAI 格式"),
          ] },
      ] },
      { id: "flags", label: ["Release features", "功能發布"], note: ["Deploy with features disabled, then enable them for selected users", "先部署程式並保持功能關閉，再對部分使用者啟用"], tools: [
        tool("LaunchDarkly", "LaunchDarkly", "https://launchdarkly.com", "closed", "The leading feature-flag SaaS", "主流的功能開關 SaaS"),
        tool("Unleash", "Unleash", "https://github.com/Unleash/unleash", "open", "Open feature-flag server you can self-host", "可自架的開源功能開關服務"),
      ] },
      { id: "observe", label: ["Observe", "持續觀測"], note: ["Metrics, logs, traces, profiles and LLM calls show what the system is doing", "指標、日誌、追蹤、效能剖析與 LLM 呼叫，看出系統現在的狀況"], parts: [
          { id: "telemetry", label: ["Telemetry collection and forwarding", "遙測收集與轉送"], tools: [
            tool("OpenTelemetry Collector", "OpenTelemetry - CNCF", "https://github.com/open-telemetry/opentelemetry-collector", "open", "Receives, processes and exports metrics, logs and traces", "接收、處理並轉送指標、日誌與追蹤資料"),
            tool("Fluent Bit", "Fluentd: Unified Logging Layer", "https://github.com/fluent/fluent-bit", "open", "Lightweight agent that collects and forwards logs", "輕量的日誌收集與轉送代理"),
          ] },
          { id: "metrics", label: ["Metrics, alerts and network monitoring", "指標、告警與網路監控"], tools: [
            tool("Prometheus", "Prometheus", "https://github.com/prometheus/prometheus", "open", "Pull-based time-series database and alerting; the cloud-native default. Alertmanager groups, silences and routes its alerts.", "拉取式時序資料庫與告警，雲原生監控標配。Alertmanager 負責告警分組、靜默與轉送。"),
            tool("Grafana", "Grafana Labs", "https://github.com/grafana/grafana", "open", "Dashboards over Prometheus, Loki and many other data sources", "儀表板，可接 Prometheus、Loki 等多種資料來源"),
            tool("Datadog", "Datadog", "https://www.datadoghq.com", "closed", "SaaS for metrics, logs and APM in one place, billed by volume. Also traces LLM and agent calls (Agent Observability) and investigates alerts with AI (Bits).", "整合指標、日誌與 APM 的 SaaS，依用量計費。也能追蹤 LLM 與代理呼叫（Agent Observability），並用 AI 調查告警（Bits）。"),
            tool("Zabbix", "Zabbix", "https://github.com/zabbix/zabbix", "open", "Hosts, network devices and services over SNMP and agents; the common open choice", "透過 SNMP 與代理監控主機、網路設備與服務，最常見的開源選擇"),
          ] },
          { id: "logs", label: ["Log storage and search", "日誌儲存與搜尋"], tools: [
            tool("Elasticsearch", "elastic", "https://github.com/elastic/elasticsearch", "partial", "Search engine at the core of the ELK stack; AGPL, SSPL or Elastic License. OpenSearch is the Apache 2.0 fork started by AWS.", "ELK 的核心搜尋引擎；可選 AGPL、SSPL 或 Elastic License。OpenSearch 是 AWS 發起、採 Apache 2.0 的分支。"),
            tool("Loki", "Grafana Labs", "https://github.com/grafana/loki", "open", "Low-cost logs that index only labels; pairs with Grafana", "只索引標籤、成本低的日誌系統，搭配 Grafana"),
            tool("Splunk Enterprise", "Cisco", "https://www.splunk.com/en_us/products/splunk-enterprise.html", "closed", "Collects, searches and analyzes logs", "收集、搜尋與分析日誌"),
          ] },
          { id: "tracing", label: ["Tracing, errors and profiling", "追蹤、錯誤與效能剖析"], tools: [
            tool("Jaeger", "Jaeger - Distributed Tracing Platform", "https://github.com/jaegertracing/jaeger", "open", "Distributed tracing: see where a request spends time across services", "分散式追蹤：看請求跨服務的耗時"),
            tool("Tempo", "Grafana Labs", "https://github.com/grafana/tempo", "open", "Grafana's trace backend, stored in object storage", "Grafana 的追蹤後端，資料存在物件儲存"),
            tool("Sentry", "Sentry", "https://github.com/getsentry/sentry", "partial", "Error tracking and performance for front and back ends; Functional Source License", "前後端錯誤追蹤與效能監控；採 FSL 授權"),
            tool("Grafana Pyroscope", "Grafana Labs", "https://github.com/grafana/pyroscope", "open", "Continuous profiling backend that shows which code uses CPU and memory; accepts OpenTelemetry Profiles", "持續效能剖析後端，找出吃 CPU 與記憶體的程式碼；可收 OpenTelemetry Profiles"),
          ] },
          { id: "llmobs", label: ["LLM observability", "LLM 觀測"], note: ["Traces of prompts, tool calls, tokens and cost for AI features", "追蹤 AI 功能的提示詞、工具呼叫、token 與成本"], tools: [
            tool("Langfuse", "Langfuse", "https://github.com/langfuse/langfuse", "partial", "LLM tracing, evals and prompt management. MIT core, commercial enterprise modules. ClickHouse acquired it in January 2026.", "提供 LLM 追蹤、評測與提示詞管理。核心採 MIT，企業模組採商業授權。ClickHouse 於 2026 年 1 月收購。"),
            tool("Arize Phoenix", "Arize AI", "https://github.com/Arize-ai/phoenix", "partial", "LLM tracing and evals on OpenTelemetry", "建立在 OpenTelemetry 上的 LLM 追蹤與評測"),
          ] },
      ] },
      { id: "incident", label: ["Incident response and recovery", "事故應變與復原"], note: ["Get paged, fix it, tell users, restore data", "接到告警、處理、通知使用者、還原資料"], parts: [
          { id: "oncall", label: ["On-call and incidents", "值班與事故"], tools: [
            tool("PagerDuty", "PagerDuty", "https://www.pagerduty.com", "closed", "On-call schedules, alert escalation and incident paging", "值班排程、告警升級與事故通知"),
            tool("incident.io", "incident.io", "https://incident.io", "closed", "Run incidents in Slack: roles, updates and postmortems", "在 Slack 裡開事故、指派角色、寫事後檢討"),
            tool("Atlassian Statuspage", "Atlassian", "https://www.atlassian.com/software/statuspage", "closed", "Public status page to tell users what is down", "對外狀態頁，告訴使用者哪裡出問題"),
          ] },
          { id: "backup", label: ["Backup and restore", "備份與還原"], tools: [
            tool("Velero", "velero-io", "https://github.com/velero-io/velero", "open", "Back up and restore Kubernetes clusters and volumes", "備份與還原 Kubernetes 叢集與磁碟"),
            tool("restic", "The restic backup program", "https://github.com/restic/restic", "open", "Fast, encrypted backups to S3 and other storage", "快速、加密的備份，可存到 S3 等儲存"),
          ] },
      ] },
    ] },
  ],
}

export const SECURITY_PAGE: RefPage = {
  id: "security",
  rail: { section: "tools" },
  mapLabel: ["Page sections", "本頁段落"],
  sections: [
    { kind: "terms", id: "terms", title: ["Core concepts", "核心觀念"], groups: [
      { id: "lists", label: ["Weakness lists and scores", "弱點清單與評分"], rows: [
        term("OWASP Top 10", "https://top10.owasp.org/2025/", "2025 edition. The most critical web application security risks.", "2025 年版。列出最重要的 Web 應用安全風險。"),
        term("OWASP API Security Top 10", "https://api-security.owasp.org/editions/2023/en/0x11-t10/", "Key API risks include broken object-level authorization. Check that callers may access each requested object.", "API 的主要風險包含物件層級授權失效。每次存取物件時，都要確認呼叫者有權限。"),
        term("OWASP Top 10 for LLM Applications", "https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/", "2026 edition. Risks include prompt injection and sensitive information disclosure.", "2026 年版。涵蓋提示詞注入與機密資訊外洩等風險。"),
        term("OWASP Top 10 for Agentic Applications", "https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/", "2026 edition. Risks include goal hijacking and tool misuse.", "2026 年版。涵蓋目標劫持與工具濫用等風險。"),
        term("CWE Top 25", "https://cwe.mitre.org/top25/", "The most dangerous kinds of code weakness, such as SQL injection and XSS", "最危險的程式弱點類型，例如 SQL injection、XSS"),
        term("CVE", "https://www.cve.org/", "A unique ID for each public vulnerability, such as CVE-2021-44228 (Log4Shell)", "公開弱點的統一編號，例如 CVE-2021-44228（Log4Shell）"),
        term("CVSS", "https://www.first.org/cvss/", "Severity score for a vulnerability, from 0 to 10", "弱點嚴重度評分，0 到 10 分"),
        term("EPSS", "https://www.first.org/epss/faq", "Estimates the chance a published vulnerability will be exploited in the wild in the next 30 days", "估計公開弱點未來 30 天遭實際利用的機率"),
        term("CISA KEV", "https://www.cisa.gov/known-exploited-vulnerabilities-catalog", "Vulnerabilities confirmed as exploited in the wild; patch these first", "已確認遭實際利用的弱點清單，應優先修補"),
      ] },
      { id: "principles", label: ["Principles", "原則"], rows: [
      term("CIA triad", "https://csrc.nist.gov/glossary/term/information_security", "Confidentiality, integrity and availability: the three properties every security control protects", "機密性、完整性、可用性：所有資安控制要保護的三個性質"),
        term("Zero Trust", "https://csrc.nist.gov/pubs/sp/800/207/final", "Being on the internal network earns no trust; verify identity and device on every access", "在內網也不預設信任，每次存取都驗證身分與裝置"),
        term("Least privilege", "https://csrc.nist.gov/glossary/term/least_privilege", "Grant only the access a task needs, including each AI agent's tools and data", "只給完成工作所需的最小權限，AI 代理的工具與資料存取也一樣"),
        term("Defense in depth", "https://csrc.nist.gov/glossary/term/defense_in_depth", "Layered controls, so one failure is not a breach", "多層防護，一層被突破還有下一層"),
        term("Shift left", undefined, "Move security checks into coding and build, where fixes are cheapest", "把安全檢查提早到寫程式與建置階段，越早修越便宜"),
        term("Shared responsibility model", "https://aws.amazon.com/compliance/shared-responsibility-model/", "The provider and customer share security duties. The split varies by service. On EC2, customers patch the guest OS and their applications.", "供應商與客戶分擔安全責任，分界依服務而異。EC2 客戶須修補客體作業系統與自身的應用程式。"),
        term("Secure by Design", "https://www.cisa.gov/sites/default/files/2023-06/principles_approaches_for_security-by-design-default_508c.pdf", "Vendors take responsibility for customer security outcomes and build security into the product lifecycle", "供應商對客戶的資安成果負責，並把安全融入產品生命週期"),
        term("Memory safety", "https://www.cisa.gov/case-memory-safe-roadmaps", "Prefer memory-safe languages for new code and publish a roadmap for existing C and C++ code", "新程式優先用記憶體安全語言，既有 C／C++ 程式碼要有遷移路線圖"),
        term("Threat modeling (STRIDE)", "https://owasp.org/www-community/Threat_Modeling", "List what can go wrong before building: spoofing, tampering, repudiation, disclosure, denial of service, elevation", "動工前先列出會出什麼事：偽冒、竄改、否認、洩漏、阻斷、提權"),
        term("Responsible disclosure and bug bounties", "https://cheatsheetseries.owasp.org/cheatsheets/Vulnerability_Disclosure_Cheat_Sheet.html", "A published way for outsiders to report flaws, sometimes with rewards", "公開讓外部回報漏洞的管道，有時附獎金"),
      ] },
      { id: "crypto", label: ["Identity and cryptography", "身分與加密"], rows: [
        term("Passkeys", "https://fidoalliance.org/passkeys/", "Phishing-resistant sign-in credentials that can sync across devices or stay bound to one device", "可防釣魚的登入憑證，可跨裝置同步或綁定單一裝置"),
        term("MFA", "https://www.cisa.gov/sites/default/files/publications/CISA_CEG_Implementing_Strong_Authentication_508_1.pdf", "Uses two or more distinct types of authentication factors. A password is one possible factor.", "使用兩種以上不同類型的驗證因素，密碼是其中一種。"),
        term("Salted password hashing", "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html", "Store passwords with a unique salt and a slow hash such as Argon2id, never plain or fast hashes", "以獨立鹽值加慢速雜湊（如 Argon2id）儲存密碼，不存明文、不用快速雜湊"),
        term("Workload identity (SPIFFE)", "https://spiffe.io/docs/latest/spiffe-about/spiffe-concepts/", "Give services and agents verifiable identities backed by short-lived credentials", "讓服務與 AI 代理各自持有可驗證的身分，並以短效憑證證明"),
        term("Post-quantum cryptography", "https://csrc.nist.gov/projects/post-quantum-cryptography", "NIST standards from 2024, such as ML-KEM; long-lived data needs a migration plan", "NIST 2024 年定案的抗量子加密標準（如 ML-KEM），長期保存的資料要規劃遷移"),
        term("OAuth 2.0 / OpenID Connect", "https://openid.net/developers/how-connect-works/", "OAuth 2.0 provides delegated authorization. OpenID Connect (OIDC) adds authentication on top.", "OAuth 2.0 提供委派授權。OpenID Connect（OIDC）在其上加入身分驗證。"),
        term("Access control models (RBAC / ABAC / ReBAC)", "https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html#prefer-attribute-and-relationship-based-access-control-over-rbac", "Grant access by role (RBAC), attributes such as department or resource type (ABAC), or relationships such as document ownership (ReBAC).", "存取控制模型：RBAC 依角色授權，ABAC 依部門或資源類型等屬性授權，ReBAC 依文件所有權等關係授權。"),
        term("Encryption in transit and at rest", "https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html", "TLS on every connection, and stored data encrypted with managed keys", "每條連線走 TLS，儲存的資料用受管金鑰加密"),
        term("PKI and X.509 certificates", "https://www.rfc-editor.org/rfc/rfc5280", "A TLS client trusts a server by following its certificate chain up to a trusted root. ACME automates issuance and renewal; under CA/B Forum SC-081, new public TLS certificates are capped at 200 days from March 2026, 100 from March 2027 and 47 from March 2029.", "TLS 用戶端沿憑證鏈追到受信任的根憑證，才信任伺服器身分。ACME 自動簽發與續期；依 CA/B Forum SC-081，新簽發的公開 TLS 憑證效期上限 2026 年 3 月起 200 天、2027 年 3 月起 100 天、2029 年 3 月起 47 天。"),
      ] },
      { id: "supply", label: ["Software supply chain", "軟體供應鏈"], rows: [
        term("SBOM", "https://www.cisa.gov/sbom", "Software bill of materials: every package and version a product contains. Common formats are SPDX and CycloneDX.", "軟體物料清單：列出產品用到的所有套件與版本。常見格式有 SPDX 與 CycloneDX。"),
        term("VEX", "https://www.cisa.gov/resources-tools/resources/minimum-requirements-vulnerability-exploitability-exchange-vex", "States whether a listed CVE is actually exploitable in a product, cutting scanner false positives", "說明列出的 CVE 在該產品中是否真的可被利用，減少掃描誤報"),
        term("SLSA", "https://slsa.dev/spec/v1.2/tracks", "Software supply chain standard with separate Source and Build tracks, each with its own levels and guarantees. Build provenance is the signed record of how an artifact was built.", "軟體供應鏈安全標準，原始碼與建置各有獨立軌道、等級與安全保證。建置來源證明是記載成品如何建置、可簽章驗證的紀錄。"),
      ] },
      { id: "frameworks", label: ["Frameworks and standards", "框架與標準"], rows: [
        term("OWASP ASVS", "https://asvs.owasp.org/", "Verifiable security requirements for designing and testing web applications", "可驗證的 Web 應用安全要求，可用於設計、測試與驗收"),
        term("NIST SSDF (SP 800-218)", "https://csrc.nist.gov/projects/ssdf", "Secure software development practices; the basis of the CISA secure software self-attestation", "安全軟體開發實務框架，也是 CISA 安全軟體自我聲明的依據"),
        term("MITRE ATT&CK", "https://attack.mitre.org/", "Knowledge base of attacker techniques, used to plan detection and drills", "攻擊手法知識庫，用來規劃偵測與演練"),
        term("NIST CSF 2.0", "https://www.nist.gov/cyberframework", "Six functions: govern, identify, protect, detect, respond, recover", "六大功能：治理、識別、保護、偵測、回應、復原"),
        term("Incident response lifecycle (NIST SP 800-61 Rev. 3)", "https://csrc.nist.gov/pubs/sp/800/61/r3/final", "Rev. 3 aligns with CSF 2.0. Prepare before incidents, then detect, contain, eradicate and recover. Preserve evidence and use lessons to improve.", "資安事件應變生命週期：第 3 版對齊 CSF 2.0。平時先準備，事發後偵測、圍堵、根除與復原。保全證據並用事件經驗改進。"),
        term("CIS Controls", "https://www.cisecurity.org/controls", "Prioritized list of security safeguards", "依優先順序排列的資安防護清單"),
        term("ISO/IEC 27001", "https://www.iso.org/standard/27001", "International certification for an information security management system", "資訊安全管理系統的國際認證標準"),
        term("SOC 2", "https://www.aicpa-cima.com/topic/audit-assurance/audit-and-assurance-greater-than-soc-2", "Audit report on a service's security controls that SaaS customers ask for", "SaaS 客戶常要求的資安控管稽核報告"),
        term("EU Cyber Resilience Act (CRA)", "https://digital-strategy.ec.europa.eu/en/policies/cra-summary", "Since September 11, 2026, manufacturers must issue a warning within 24 hours of learning of an actively exploited vulnerability or severe product security incident and notify within 72 hours. Main requirements, including SBOMs, apply from December 11, 2027.", "歐盟網路韌性法案：自 2026 年 9 月 11 日起，製造商得知漏洞遭實際利用或產品發生重大資安事件後，須在 24 小時內預警，並在 72 小時內通報。含 SBOM 在內的主要義務自 2027 年 12 月 11 日起適用。"),
        term("MITRE ATLAS", "https://atlas.mitre.org", "ATT&CK-style catalogue of attacks on AI systems", "ATT&CK 風格的 AI 系統攻擊手法知識庫"),
        term("NIST AI RMF", "https://www.nist.gov/itl/ai-risk-management-framework", "US framework for managing AI risk, with a generative AI profile", "美國的 AI 風險管理框架，含生成式 AI 專章"),
        term("EU AI Act", "https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai", "EU rules vary by AI risk. General-purpose AI model obligations began August 2, 2025, and Article 50 transparency rules began August 2, 2026. High-risk rules for Annex III and Annex I systems apply from December 2, 2027 and August 2, 2028, respectively.", "歐盟人工智慧法案：依 AI 風險分級管理。通用 AI 模型義務自 2025 年 8 月 2 日起適用，第 50 條透明度義務自 2026 年 8 月 2 日起適用。附件三與附件一的高風險系統義務分別自 2027 年 12 月 2 日及 2028 年 8 月 2 日起適用。"),
      ] },
      { id: "agent-security", label: ["AI and agent security", "AI 系統與 AI 代理安全"], rows: [
        term("Prompt injection", "https://genai.owasp.org/llm2026/llm012026-prompt-injection/", "Untrusted instructions can steer a model off task. Direct injection comes through user input, indirect injection through sources such as retrieved documents.", "提示詞注入可用不受信任的指令讓模型偏離任務。直接注入來自使用者輸入，間接注入可來自檢索到的文件等來源。"),
        term("Tool isolation", "https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html", "Run tools in a sandbox and restrict access to files and the network", "在沙箱內執行工具，限制檔案與網路存取"),
      ] },
    ] },
    { kind: "tools", id: "tools", title: ["Security pipeline", "資安流水線"], note: ["From code checks and artifact signing through pre-release testing, deployment and runtime protection.", "涵蓋程式碼檢查、成品簽章、發布前測試、部署及執行期防護。"], groups: [
      { id: "code", label: ["Code scanning (SAST)", "程式碼掃描（SAST）"], tools: [
        tool("Semgrep", "Semgrep", "https://github.com/semgrep/semgrep", "partial", "Rule-based scanning for many languages; community edition LGPL, Pro is paid", "以規則掃描多種語言；社群版 LGPL，Pro 版付費"),
        tool("CodeQL", "GitHub", "https://github.com/github/codeql", "partial", "Queries code as data. Queries are MIT; the engine is free for open source only.", "把程式碼當資料查詢。查詢規則 MIT，引擎僅開源專案免費。"),
        tool("SonarQube", "Sonar", "https://github.com/SonarSource/sonarqube", "partial", "Code quality and security checks; community build LGPL", "程式品質與安全檢查；社群版 LGPL"),
      ] },
      { id: "deps", label: ["Dependencies and SBOM (SCA)", "相依套件與 SBOM（SCA）"], tools: [
        tool("Dependabot", "Dependabot", "https://github.com/dependabot/dependabot-core", "open", "Built into GitHub: opens PRs to upgrade vulnerable packages", "GitHub 內建，自動開 PR 升級有弱點的套件"),
        tool("Snyk", "Snyk", "https://snyk.io", "closed", "SaaS scanning for packages, code and containers; free tier has limits", "SaaS 掃描套件、程式碼與容器；免費方案有額度"),
        tool("Renovate", "Mend Renovate Bot", "https://github.com/renovatebot/renovate", "open", "Automated dependency update PRs for almost any ecosystem", "幾乎支援所有生態系的相依套件自動更新 PR"),
      ] },
      { id: "secrets", label: ["Leaked secrets", "機密資訊外洩"], tools: [
        tool("Gitleaks", "Gitleaks", "https://github.com/gitleaks/gitleaks", "open", "Finds API keys and passwords in Git history", "掃描 Git 歷史裡的 API 金鑰與密碼"),
        tool("TruffleHog", "Truffle Security", "https://github.com/trufflesecurity/trufflehog", "open", "Finds leaked credentials and checks whether they still work", "找出外洩憑證，並驗證是否仍有效"),
        tool("GitGuardian", "GitGuardian", "https://www.gitguardian.com", "closed", "SaaS secret detection across repos and CI", "掃描儲存庫與 CI，偵測機密資訊外洩的 SaaS"),
      ] },
      { id: "build", label: ["Scan and sign artifacts", "掃描與簽署成品"], parts: [
          { id: "scanning", label: ["Image and IaC scanning", "映像與 IaC 掃描"], tools: [
            tool("Trivy", "Aqua Security", "https://github.com/aquasecurity/trivy", "open", "One scanner for images, file systems, IaC, secrets and SBOMs", "一個工具掃映像、檔案系統、IaC、機密資訊與 SBOM"),
          ] },
          { id: "signing", label: ["Artifact signing and verification", "成品簽章與驗證"], tools: [
            tool("Cosign", "sigstore", "https://github.com/sigstore/cosign", "open", "Sign and verify container images with Sigstore, without managing keys", "用 Sigstore 簽署與驗證容器映像，免自行管理金鑰"),
          ] },
      ] },
      { id: "test", label: ["Testing before release", "發布前測試"], parts: [
          { id: "security-testing", label: ["Dynamic testing (DAST) and penetration testing", "動態測試（DAST）與滲透測試"], tools: [
            tool("ZAP", "ZAP", "https://github.com/zaproxy/zaproxy", "open", "Web scanner and intercepting proxy run by the independent ZAP Core Team, with support from Checkmarx", "網站弱點掃描與攔截代理，由獨立的 ZAP 核心團隊管理，Checkmarx 提供支持"),
            tool("Burp Suite", "PortSwigger", "https://portswigger.net/burp", "closed", "The intercepting proxy most web pentesters use", "網站滲透測試最常用的攔截代理"),
            tool("Nuclei", "ProjectDiscovery", "https://github.com/projectdiscovery/nuclei", "open", "Fast scans for known issues from YAML templates", "用 YAML 模板快速掃描已知弱點"),
            tool("Nmap", "nmap", "https://github.com/nmap/nmap", "partial", "Network and port scanner; Nmap Public Source License", "網路與連接埠掃描；採 NPSL 授權"),
            tool("Metasploit", "Rapid7", "https://github.com/rapid7/metasploit-framework", "open", "Penetration testing framework with a large module library", "滲透測試框架，內建大量攻擊模組"),
          ] },
          { id: "ai-evals", label: ["AI evaluations", "AI 評測"], tools: [
            tool("garak", "NVIDIA Corporation", "https://github.com/NVIDIA/garak", "open", "Scans LLMs for prompt injection, jailbreaks and other weaknesses", "掃描 LLM 的提示詞注入、越獄等弱點"),
            tool("promptfoo", "promptfoo", "https://github.com/promptfoo/promptfoo", "open", "Tests prompts, agents and RAG, including red teaming. Acquired by OpenAI.", "測試提示詞、AI 代理與 RAG，含紅隊演練。由 OpenAI 收購。"),
          ] },
      ] },
      { id: "admission", label: ["Kubernetes admission control", "Kubernetes 准入控制"], tools: [
        tool("Kyverno", "Kyverno", "https://github.com/kyverno/kyverno", "open", "Enforces policies when resources are admitted to a Kubernetes cluster", "在資源進入 Kubernetes 叢集時執行政策"),
        tool("Gatekeeper", "Open Policy Agent", "https://github.com/open-policy-agent/gatekeeper", "open", "Uses the OPA policy engine to enforce Kubernetes admission rules", "以 OPA 政策引擎執行 Kubernetes 准入規則"),
      ] },
      { id: "runtime", label: ["Runtime protection and investigation", "執行期防護與調查"], parts: [
          { id: "container-runtime", label: ["Endpoint, container and kernel runtime security", "端點、容器與核心層執行期安全"], tools: [
            tool("Falco", "Falco", "https://github.com/falcosecurity/falco", "open", "Detects unusual system calls in containers and hosts", "偵測容器與主機上的異常系統呼叫"),
            tool("CrowdStrike Falcon", "CrowdStrike", "https://www.crowdstrike.com/platform/", "closed", "Endpoint detection and response (EDR) market leader", "端點偵測與回應（EDR）的市場龍頭"),
            tool("gVisor", "CNCF", "https://github.com/gvisor/gvisor", "open", "Sandboxes code run by AI agents in containers using a userspace kernel that handles system calls.", "以處理系統呼叫的使用者空間核心，隔離 AI 代理在容器內執行的程式碼。"),
            tool("Firecracker", "firecracker-microvm", "https://github.com/firecracker-microvm/firecracker", "open", "Uses lightweight KVM microVMs to isolate workloads such as code run by AI agents.", "以輕量的 KVM 微型虛擬機隔離工作負載，例如 AI 代理執行的程式碼。"),
          ] },
          { id: "siem", label: ["SIEM", "安全資訊與事件管理（SIEM）"], tools: [
            tool("Microsoft Sentinel", "Microsoft", "https://learn.microsoft.com/azure/sentinel/", "closed", "Cloud SIEM with built-in AI investigation", "雲端 SIEM，內建 AI 調查"),
            tool("Splunk Enterprise Security", "Cisco", "https://www.splunk.com/en_us/products/splunk-enterprise-security-features.html", "closed", "Long-standing enterprise SIEM", "老牌企業級 SIEM"),
            tool("Wazuh", "Wazuh", "https://github.com/wazuh/wazuh", "open", "Open-source SIEM and XDR for log analysis, intrusion detection and compliance", "開源 SIEM 與 XDR，做日誌分析、入侵偵測與合規"),
          ] },
          { id: "network", label: ["Network detection, WAF and investigation", "網路偵測、WAF 與調查"], tools: [
            tool("Suricata", "Open Information Security Foundation", "https://github.com/OISF/suricata", "open", "Network intrusion detection and prevention (IDS/IPS)", "網路入侵偵測與防禦（IDS／IPS）"),
            tool("Wireshark", "Wireshark Foundation", "https://www.wireshark.org", "open", "Capture and inspect network packets", "擷取並分析網路封包"),
            tool("OWASP CRS", "OWASP CRS project", "https://github.com/coreruleset/coreruleset", "open", "Open WAF rule set against common web attacks, used with ModSecurity and Coraza", "對抗常見 Web 攻擊的開源 WAF 規則集，搭配 ModSecurity、Coraza 使用"),
          ] },
          { id: "ai-runtime", label: ["AI runtime protection", "AI 執行期防護"], tools: [
            tool("NeMo Guardrails", "NVIDIA-NeMo", "https://github.com/NVIDIA-NeMo/Guardrails", "open", "Programmable input and output guardrails for LLM apps", "可程式化的 LLM 輸入與輸出防護"),
          ] },
      ] },
    ] },
    { kind: "tools", id: "controls", title: ["Cross-stage controls", "跨階段控制"], groups: [
      { id: "identity", label: ["Identity and secrets management", "身分與機密資訊管理"], parts: [
          { id: "sign-in", label: ["Identity, single sign-on and zero-trust access", "身分、單一登入與零信任存取"], tools: [
            tool("Keycloak", "Keycloak", "https://github.com/keycloak/keycloak", "open", "Single sign-on and identity management over OIDC and SAML", "單一登入（SSO）與身分管理，支援 OIDC、SAML"),
            tool("Okta", "Okta", "https://www.okta.com", "closed", "Leading SaaS for workforce and customer sign-in", "員工與客戶登入的主流 SaaS"),
            tool("Microsoft Entra ID", "Microsoft", "https://www.microsoft.com/security/business/identity-access/microsoft-entra-id", "closed", "Formerly Azure AD; identity for Microsoft 365 shops", "原 Azure AD，Microsoft 365 環境的身分服務"),
            tool("Tailscale", "Tailscale", "https://github.com/tailscale/tailscale", "partial", "Identity-based WireGuard mesh VPN that reaches private servers without opening ports", "以身分驗證的 WireGuard 網狀 VPN，不開連接埠就能連到內網主機"),
          ] },
          { id: "workload-identity", label: ["Secrets and key management", "機密與金鑰管理"], tools: [
            tool("Vault", "HashiCorp", "https://github.com/hashicorp/vault", "partial", "Secrets, certificates and encryption as a service; BSL since 2023. OpenBao is the open fork from before the license change.", "提供機密資訊管理、憑證與加密服務。2023 年起改採 BSL；OpenBao 是改授權前的開源分支。"),
            tool("AWS KMS", "Amazon", "https://aws.amazon.com/kms/", "closed", "Managed encryption keys with envelope encryption; S3, EBS and RDS encrypt with it", "託管加密金鑰與信封加密，S3、EBS、RDS 都用它加密"),
          ] },
          { id: "passwords", label: ["Password management", "密碼管理"], tools: [
            tool("1Password", "1Password", "https://1password.com", "closed", "Team password and secret manager", "團隊密碼與機密管理"),
            tool("Bitwarden", "Bitwarden", "https://github.com/bitwarden/server", "partial", "Self-hostable password manager. Server core uses AGPLv3, with some commercially licensed enterprise modules.", "可自架的密碼管理工具。伺服器核心採 AGPLv3，部分企業模組採商業授權。"),
          ] },
      ] },
      { id: "configuration-audits", label: ["Environment configuration audits", "環境組態稽核"], tools: [
        tool("Prowler", "Prowler", "https://github.com/prowler-cloud/prowler", "open", "Audits cloud environments such as AWS, Azure and Google Cloud", "稽核 AWS、Azure、Google Cloud 等雲端環境"),
        tool("Wiz", "Wiz", "https://www.wiz.io", "closed", "Cloud-native application protection platform (CNAPP) that links misconfigurations, identities and workload exposure across clouds", "雲端原生應用防護平台（CNAPP），跨雲關聯組態、身分權限與工作負載曝險"),
      ] },
    ] },
  ],
}

const pattern = (name: string, slug: string, en: string, zh: string) => term(name, `https://refactoring.guru/design-patterns/${slug}`, en, zh)

export const ENGINEERING_PAGE: RefPage = {
  id: "engineering",
  mapLabel: ["Page sections", "本頁段落"],
  sections: [
    { kind: "terms", id: "principles", title: ["Design principles", "設計原則"], groups: [
      { id: "all", label: ["Principles", "原則"], rows: [
        term("SOLID", "https://en.wikipedia.org/wiki/SOLID", "Single responsibility, open–closed, Liskov substitution, interface segregation, dependency inversion", "單一職責、開放封閉、里氏替換、介面隔離、依賴反轉五原則"),
        term("DRY", "https://en.wikipedia.org/wiki/Don%27t_repeat_yourself", "Each piece of knowledge has one place where it is defined", "同一份知識只在一處定義"),
        term("KISS", "https://en.wikipedia.org/wiki/KISS_principle", "Prefer the simple design that works", "能簡單就不要複雜"),
        term("YAGNI", "https://martinfowler.com/bliki/Yagni.html", "Do not build a feature until it is needed", "還用不到的功能先不要做"),
        term("Separation of concerns", "https://en.wikipedia.org/wiki/Separation_of_concerns", "Different responsibilities live in different modules", "不同職責放在不同模組"),
        term("Cohesion and coupling", "https://ieeecs-media.computer.org/media/education/swebok/swebok-v3.pdf#page=52", "High cohesion groups related responsibilities in a module. Loose coupling keeps dependencies between modules small, for example by talking only to direct collaborators (Law of Demeter).", "內聚與耦合：高內聚讓相關職責集中在同一模組，低耦合讓模組間的依賴維持在最低限度，例如只跟直接協作者互動（Law of Demeter）。"),
        term("Composition over inheritance", "https://en.wikipedia.org/wiki/Composition_over_inheritance", "Reuse behavior by combining objects, not by deep class trees", "優先用組合重用行為，少用深層繼承"),
      ] },
    ] },
    { kind: "terms", id: "architecture", title: ["Architecture", "架構"], groups: [
      { id: "system", label: ["System shape", "系統整體"], rows: [
        term("Layered", "https://en.wikipedia.org/wiki/Multitier_architecture", "Presentation, business and data layers, each calling only the one below", "表現、業務、資料分層，每層只呼叫下一層"),
        term("Modular monolith", undefined, "One deployment, split inside into modules with clear domain boundaries", "單一部署，內部依領域切成邊界清楚的模組"),
        term("Microservices", "https://martinfowler.com/articles/microservices.html", "Small services split by business capability, each deployed on its own", "依業務能力拆成可獨立部署的小服務"),
        term("Conway's Law and Team Topologies", "https://teamtopologies.com/key-concepts", "System boundaries tend to reflect how teams communicate. Team Topologies uses clear team responsibilities and platform support to manage cognitive load.", "康威定律與團隊拓樸：系統邊界往往反映團隊的溝通方式。團隊拓樸透過明確的團隊職責與平台支援來控制認知負荷。"),
        term("Event-driven", "https://martinfowler.com/articles/201701-event-driven.html", "Services talk through events, so the sender does not know the receivers", "服務透過事件溝通，發送方不必認識接收方"),
        term("Serverless", "https://martinfowler.com/articles/serverless.html", "The provider manages the underlying compute. Apps can use managed functions and backend services.", "由供應商管理底層運算環境，可使用託管函式與後端服務。"),
        term("API gateway", "https://microservices.io/patterns/apigateway.html", "Single entry point that handles auth, routing and rate limits", "所有請求的單一入口，處理驗證、路由與限流"),
        term("Strangler fig", "https://martinfowler.com/bliki/StranglerFigApplication.html", "Replace a legacy system piece by piece behind the same front door", "新系統逐步包住並取代舊系統"),
      ] },
      { id: "inside", label: ["Inside the code", "程式內部"], rows: [
        term("Hexagonal (ports and adapters)", "https://alistair.cockburn.us/hexagonal-architecture/", "Core logic reaches the outside through interfaces, so the database and UI can be swapped. Clean Architecture states the same rule: dependencies point inward.", "核心邏輯透過介面接外部，資料庫與 UI 可以替換。Clean Architecture 是同一原則：依賴只往內指向業務規則。"),
        term("Dependency injection", "https://martinfowler.com/articles/injection.html", "A component receives its dependencies from outside, so implementations can be swapped and tested in isolation", "元件的依賴由外部提供，實作可替換，也方便隔離測試"),
        term("Domain-Driven Design", "https://www.domainlanguage.com/ddd/", "Model the business: bounded contexts, ubiquitous language, aggregates", "以業務領域建模：限界上下文、通用語言、聚合"),
        term("CQRS", "https://martinfowler.com/bliki/CQRS.html", "Separate models for reading and for writing", "讀和寫用不同的模型"),
        term("Event sourcing", "https://martinfowler.com/eaaDev/EventSourcing.html", "Store the stream of events instead of the latest state; replay to rebuild", "存事件流而非最新狀態，可重播還原"),
        term("MVC", "https://developer.mozilla.org/en-US/docs/Glossary/MVC", "Model, view and controller kept apart; the base of most web and UI frameworks", "模型、畫面、控制分開；多數網頁與 UI 框架的基礎"),
      ] },
      { id: "api", label: ["API styles, contracts and transports", "API 風格、契約與傳輸"], rows: [
        term("REST", "https://ics.uci.edu/~taylor/documents/2002-REST-TOIT.pdf", "An architectural style with constraints such as stateless requests and a uniform interface to resources", "一種架構風格，約束包含無狀態請求，以及透過統一介面操作資源"),
        term("GraphQL", "https://graphql.org", "The client asks for exactly the fields it needs in one query", "用戶端一次查詢，只取所需欄位"),
        term("gRPC", "https://grpc.io", "Typed, fast calls between services over HTTP/2, defined in Protocol Buffers; field numbers keep versions compatible", "服務之間有型別、走 HTTP/2 的快速呼叫，以 Protocol Buffers 定義；欄位編號維持跨版本相容"),
        term("Webhooks", "https://en.wikipedia.org/wiki/Webhook", "The other system calls your URL when something happens", "事件發生時，對方主動打你的網址"),
        term("OpenAPI", "https://spec.openapis.org/oas/", "Specification for describing HTTP APIs, used to generate docs, clients and tests", "HTTP API 的描述規格，可用來產生文件、用戶端與測試"),
        term("JSON Schema", "https://json-schema.org/specification", "Standard for describing and validating JSON; OpenAPI, structured outputs and MCP tools use it", "描述與驗證 JSON 的標準，OpenAPI、結構化輸出與 MCP 工具都用它"),
        term("AsyncAPI", "https://www.asyncapi.com/docs/reference/specification/latest", "Describes contracts for event-driven APIs, including channels, operations and messages", "描述事件驅動 API 的契約，包含通道、操作與訊息"),
        term("WebSocket", "https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API", "Lets a client and server both send messages over one persistent connection", "讓用戶端與伺服器透過同一條長連線互傳訊息"),
        term("Server-sent events (SSE)", "https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events", "Streams events one way from server to client over HTTP", "透過 HTTP 將事件從伺服器單向串流到用戶端"),
      ] },
    ] },
    { kind: "terms", id: "patterns", title: ["Design patterns (GoF)", "設計模式（GoF）"], note: ["Selected patterns from the 1994 book Design Patterns. Links include diagrams and code examples.", "選自 1994 年的《Design Patterns》。連結附圖解與程式範例。"], groups: [
      { id: "creational", label: ["Creational", "建立型"], rows: [
        pattern("Factory Method", "factory-method", "Let a subclass decide which object to create", "交給子類別決定要建立哪個物件"),
        pattern("Builder", "builder", "Assemble a complex object step by step", "一步步組出複雜物件"),
      ] },
      { id: "structural", label: ["Structural", "結構型"], rows: [
        pattern("Adapter", "adapter", "Convert one interface so incompatible classes can work together", "轉換介面，讓不相容的類別合作"),
        pattern("Decorator", "decorator", "Wrap an object to add behavior without changing its class", "不改原類別，外包一層加功能"),
        pattern("Facade", "facade", "One simple entry point to a complex subsystem", "給複雜子系統一個簡單入口"),
        pattern("Proxy", "proxy", "A stand-in that controls access, for caching or lazy loading", "代替原物件控制存取，例如快取、延遲載入"),
      ] },
      { id: "behavioral", label: ["Behavioral", "行為型"], rows: [
        pattern("Strategy", "strategy", "Package interchangeable algorithms as objects", "把演算法包成可替換的物件"),
        pattern("Observer", "observer", "Notify every subscriber when state changes", "狀態改變時通知所有訂閱者"),
        pattern("Command", "command", "Turn a request into an object that can be queued or undone", "把請求包成物件，可排隊或復原"),
        pattern("State", "state", "Change behavior when the object's state changes", "物件依狀態切換行為"),
        pattern("Chain of Responsibility", "chain-of-responsibility", "Pass a request along a chain of handlers, as middleware does", "請求沿著處理者鏈傳遞，例如 middleware"),
      ] },
    ] },
    { kind: "terms", id: "distributed", title: ["Distributed system patterns", "分散式系統模式"], groups: [
      { id: "resilience", label: ["Resilience", "韌性"], rows: [
        term("Timeout / deadline propagation", "https://grpc.io/docs/guides/deadlines/", "Pass the remaining time budget to downstream calls so work stays within the original deadline", "將剩餘時間預算傳給下游呼叫，讓各服務在原請求的期限內完成工作"),
        term("Retry with backoff and jitter", "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/", "Wait longer after each failure, with randomness, before retrying", "失敗後等待時間逐次加長並加隨機量，再重試"),
        term("Circuit breaker", "https://martinfowler.com/bliki/CircuitBreaker.html", "Stop calling a failing dependency for a while to prevent cascading failure", "下游持續失敗就先斷開，避免連鎖崩潰"),
        term("Bulkhead", "https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead", "Separate resource pools so one exhausted pool does not sink the rest", "隔離資源池，一處耗盡不拖垮全部"),
        term("Idempotency", "https://www.rfc-editor.org/rfc/rfc9110.html#name-idempotent-methods", "Repeating a request has the same intended effect as sending it once. Responses can differ. Message consumers do this by tracking processed message IDs.", "重送請求與只送一次的預期效果相同，回應可以不同。訊息消費端靠記錄已處理的訊息 ID 做到。"),
        term("Rate limiting", "https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern", "Cap how fast callers can send requests, to protect the service and share capacity", "限制呼叫頻率，保護服務也公平分配容量"),
        term("Concurrency control and backpressure", "https://www.reactivemanifesto.org/glossary#back-pressure", "Pessimistic concurrency control locks data up front. Optimistic control checks for conflicts when saving. Backpressure lets a busy consumer signal producers to slow down.", "並行控制與背壓：悲觀控制先鎖定資料，樂觀控制在寫入時檢查衝突。背壓讓處理不及的消費端通知生產端放慢。"),
      ] },
      { id: "data", label: ["Data and integration", "資料與整合"], rows: [
        term("ACID and transaction isolation", "https://www.postgresql.org/docs/current/transaction-iso.html", "Atomicity, consistency, isolation and durability. Isolation levels govern which changes concurrent transactions see and when retries may be needed.", "原子性、一致性、隔離性與持久性。隔離等級決定並行交易能看見哪些變更，以及何時可能需要重試。"),
        term("Saga", "https://microservices.io/patterns/data/saga.html", "Split a cross-service transaction into steps, with compensations on failure", "跨服務交易拆成多步，失敗時執行補償動作"),
        term("Durable execution", "https://docs.temporal.io/durable-execution", "Persist a workflow's event history so it can resume after failure, as Temporal does. This supports long-running AI agents that call tools or wait for human approval.", "持久化執行：保存工作流程的事件日誌，故障後可接續執行，例如 Temporal。適用於需要呼叫工具或等待人工核准的長時 AI 代理。"),
        term("Transactional outbox", "https://microservices.io/patterns/data/transactional-outbox.html", "Write data and its event in one transaction, then publish the event", "資料與待發事件在同一交易寫入，再送出事件"),
        term("Change data capture (CDC)", "https://debezium.io/documentation/reference/stable/architecture.html", "Stream row changes from the database transaction log to other systems", "從資料庫交易日誌把資料變更串流到其他系統"),
        term("Message delivery semantics", "https://kafka.apache.org/43/design/design/#message-delivery-semantics", "At-most-once may lose messages. At-least-once may redeliver them. Exactly-once means each message is processed once within the scope of the guarantee.", "至多一次可能遺失訊息，至少一次可能重複投遞，恰好一次則在保證範圍內讓每則訊息只處理一次。"),
        term("Expand–migrate–contract", "https://martinfowler.com/bliki/ParallelChange.html", "Add the new database schema or API alongside the old one, migrate clients and data as needed, then remove the old version.", "先讓新舊資料庫結構或 API 並行，依需要逐步遷移用戶端與資料，最後移除舊版。"),
        term("CAP theorem", "https://cs.nyu.edu/~apanda/classes/sp25/papers/gilbert02brewers.pdf", "During a network partition, a system cannot guarantee both linearizability and a response to every request that reaches a non-failing node.", "網路分割期間，系統無法同時保證線性一致性，以及每個送達正常節點的請求都得到回應。"),
        term("Consensus (Raft)", "https://raft.github.io/raft.pdf", "Nodes agree on the entries and order of a replicated log. Raft does this with an elected leader.", "多個節點對複寫日誌的內容與順序達成共識。Raft 透過選出的領導節點協調。"),
        term("Replication and partitioning (sharding)", "https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding", "Replication copies data across nodes. Asynchronous replicas can lag. Sharding splits data by key. Watch for hot keys, and use consistent hashing to limit data movement when shards change.", "資料複寫與分片：複寫將資料複製到多個節點，非同步副本可能落後。分片依鍵值拆分資料，要留意熱點鍵。一致性雜湊可減少分片增減時搬移的資料量。"),
        term("Cache-aside", "https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside", "Read the cache first; on a miss, load from the database and fill the cache", "先讀快取，沒有再查資料庫並寫回快取"),
        term("Eventual consistency", "https://www.allthingsdistributed.com/2008/12/eventually_consistent.html", "Replicas eventually converge once updates stop", "停止更新後，各副本最終會收斂到一致狀態"),
      ] },
    ] },
    { kind: "terms", id: "llm", title: ["LLM applications", "LLM 應用"], groups: [
      { id: "all", label: ["Patterns", "模式"], rows: [
        term("RAG", "https://arxiv.org/abs/2005.11401", "Retrieve relevant documents first, then let the model answer from them", "先檢索相關資料再交給模型回答，可用私有資料、減少幻覺"),
        term("Workflows and agents", "https://www.anthropic.com/engineering/building-effective-agents", "Workflows follow fixed steps. AI agents choose their own steps. Use the simplest approach that works.", "工作流程遵循固定步驟，AI 代理自行決定步驟。選擇能完成任務的最簡單方式。"),
        term("Evals", "https://developers.openai.com/api/docs/guides/evaluation-best-practices", "Evaluate model outputs and agent behavior. Add production cases to ongoing regression evaluations.", "評估模型輸出與 AI 代理的行為，並把正式環境案例納入持續的迴歸評測。"),
        term("Tool use (function calling)", "https://docs.claude.com/en/docs/agents-and-tools/tool-use/overview", "The model asks your code to run a function and reads the result", "模型請你的程式執行函式，再讀取結果"),
        term("Structured outputs", "https://developers.openai.com/api/docs/guides/structured-outputs", "Constrain model output to a schema so code can process it", "用結構描述約束模型輸出，讓程式直接處理"),
        term("Context engineering", "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents", "Choose what goes into the context window at each step: instructions, tools, memory, retrieved data", "決定每一步放進 context 的內容：指示、工具、記憶與檢索資料"),
        term("Embeddings and vector search", "https://learn.microsoft.com/en-us/azure/search/retrieval-augmented-generation-overview", "Represent text as vectors to find similar content. RAG often uses vector search and can combine it with keyword search.", "把文字轉成向量來找相似內容。向量搜尋是 RAG 常用的檢索方式之一，也可搭配關鍵字搜尋。"),
        term("Guardrails", "https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html", "Check, limit or block model inputs, outputs and AI agent tool actions according to policy.", "依政策檢查、限制或阻擋模型的輸入、輸出及 AI 代理的工具動作。"),
      ] },
      { id: "protocols", label: ["Protocols and specifications", "協定與規格"], rows: [
        term("MCP", "https://modelcontextprotocol.io/specification/2026-07-28/basic/transports", "Connects AI apps to tools and data. Remote servers use Streamable HTTP, which can stream via SSE.", "連接 AI 應用與工具、資料。遠端伺服器使用 Streamable HTTP，可透過 SSE 串流。"),
        term("A2A (Agent2Agent)", "https://a2a-protocol.org/latest/blog/2026/03/12/a2a-protocol-ships-v10-production-ready-standard-for-agent-to-agent-communication/", "Open protocol for agents to communicate and collaborate across systems", "讓不同系統的 AI 代理互通與協作的開放協定"),
        term("Agent Skills", "https://agentskills.io", "Folders of instructions and scripts an agent loads only when a task needs them", "AI 代理在任務需要時才載入的指示與腳本資料夾"),
      ] },
    ] },
    { kind: "terms", id: "practices", title: ["Practices", "開發實務"], groups: [
      { id: "flow", label: ["How work gets done", "開發流程"], rows: [
        term("User story and acceptance criteria", "https://www.atlassian.com/agile/project-management/user-stories", "A requirement written from the user's side, with the conditions that prove it is done. Write the criteria as Given / When / Then (Gherkin) and run them with Cucumber; with coding agents, write this spec and a plan before the agent implements.", "從使用者角度寫的需求，加上證明完成的條件。條件可寫成 Given / When / Then（Gherkin）並用 Cucumber 執行；交給 AI 代理時，先寫好規格與計畫再讓它實作。"),
        term("TDD", "https://martinfowler.com/bliki/TestDrivenDevelopment.html", "Write a failing test, make it pass, then refactor", "先寫失敗的測試，再寫剛好通過的程式，最後重構"),
        term("Test pyramid", "https://martinfowler.com/articles/practical-test-pyramid.html", "Many unit tests, fewer integration tests, fewest end-to-end tests", "大量單元測試、較少整合測試、最少端對端測試"),
        term("Test doubles", "https://martinfowler.com/bliki/TestDouble.html", "Stubs, fakes and mocks stand in for real dependencies in tests", "以 stub、fake、mock 在測試中替代真實依賴"),
        term("Property-based testing and fuzzing", "https://hypothesis.readthedocs.io/en/latest/", "Property-based tests generate inputs to check invariants. Fuzzing tries many varied inputs to uncover crashes and other failures.", "屬性測試與模糊測試：屬性測試自動產生輸入，驗證不變量。模糊測試嘗試大量不同輸入，找出崩潰等故障。"),
        term("Consumer-driven contract testing", "https://docs.pact.io/getting_started/how_pact_works", "Consumers record the interface behavior they rely on and providers verify it before release", "使用方記錄依賴的介面行為，提供方在發布前驗證相容性"),
        term("Trunk-based development", "https://trunkbaseddevelopment.com/", "Short-lived branches merged back to main often", "短命分支，頻繁合回主幹"),
        term("Code review", "https://google.github.io/eng-practices/review/", "Google's published guide for reviewers and authors", "Google 公開的 code review 指南"),
        term("Pair programming", "https://martinfowler.com/articles/on-pair-programming.html", "Two people at one task; with AI, the agent is often the second", "兩人共同完成一項程式工作，也可由 AI 代理擔任搭檔"),
        term("Scrum", "https://www.scrumguides.org", "Fixed-length sprints with planning, daily stand-up, review and retrospective", "固定長度的 Sprint，含規劃、每日站會、檢視與回顧"),
        term("Kanban", "https://en.wikipedia.org/wiki/Kanban_(development)", "Tickets flow across board columns with limits on work in progress", "工作單在看板欄位間流動，限制同時進行的數量"),
        term("Refactoring", "https://refactoring.com/", "Improve structure without changing behavior", "不改行為，改善結構"),
        term("Technical debt", "https://martinfowler.com/bliki/TechnicalDebt.html", "Shortcuts in internal quality that charge interest as extra effort on every later change", "內部品質的妥協會像利息一樣，讓之後每次修改都多花力氣"),
      ] },
      { id: "coding-agents", label: ["Working with coding agents", "與 AI 代理協作寫程式"], rows: [
        term("AGENTS.md", "https://agents.md", "A README for AI coding agents: build, test and style rules they read before working", "供 AI 代理開工前閱讀的 README，包含建置、測試與程式風格規則"),
      ] },
      { id: "conventions", label: ["Versions and documentation", "版本與文件慣例"], rows: [
        term("Semantic Versioning", "https://semver.org/", "Use major, minor and patch versions. From 1.0.0 onward, bump the major version when the public API changes incompatibly.", "版號分為主版號、次版號與修訂號。自 1.0.0 起，公開 API 出現不相容變更時升主版號。"),
        term("Conventional Commits", "https://www.conventionalcommits.org/", "Commit messages like feat: and fix:, so changelogs can be generated", "feat:、fix: 等格式化 commit 訊息，可自動產生 changelog"),
        term("ADR", "https://adr.github.io/", "Architecture decision records: what was decided and why", "架構決策紀錄：做了什麼決定、為什麼"),
        term("C4 model", "https://c4model.com/", "Four zoom levels of architecture diagrams: context, containers, components, code", "四層縮放的架構圖：系統情境、容器、元件、程式碼"),
      ] },
    ] },
    { kind: "terms", id: "books", title: ["Classic books", "經典書籍"], groups: [
      { id: "all", label: ["Books", "書"], rows: [
        term("Design Patterns", undefined, "Gamma, Helm, Johnson, Vlissides (1994). The source of the 23 GoF patterns.", "Gamma、Helm、Johnson、Vlissides（1994）。GoF 23 種模式的原典。"),
        term("Refactoring, 2nd ed.", undefined, "Martin Fowler (2018). A catalog of refactorings, examples in JavaScript.", "Martin Fowler（2018）。重構手法目錄，範例改用 JavaScript。"),
        term("Domain-Driven Design", undefined, "Eric Evans (2003). The book that defined DDD.", "Eric Evans（2003）。DDD 的原典。"),
        term("Designing Data-Intensive Applications, 2nd ed.", "https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/", "Martin Kleppmann and Chris Riccomini (2026). Replication, partitioning, consistency and streams.", "Martin Kleppmann、Chris Riccomini（2026）。複製、分割、一致性與串流處理。"),
        term("A Philosophy of Software Design, 2nd ed.", "https://web.stanford.edu/~ouster/cgi-bin/book.php", "John Ousterhout (2021). Reduce complexity with deep modules and information hiding.", "John Ousterhout（2021 年）。用深模組與資訊隱藏降低複雜度。"),
        term("Release It!, 2nd ed.", undefined, "Michael Nygard (2018). Stability patterns for production, such as circuit breakers.", "Michael Nygard（2018）。正式環境的穩定性模式，例如斷路器。"),
        term("The Pragmatic Programmer, 20th anniversary ed.", undefined, "David Thomas, Andrew Hunt (2019). Habits of effective developers.", "David Thomas、Andrew Hunt（2019）。高效開發者的習慣。"),
        term("The Mythical Man-Month", undefined, "Fred Brooks (1975, anniversary ed. 1995). Adding people to a late project makes it later.", "Fred Brooks（1975，1995 年紀念版）。替落後的專案加人只會更晚。"),
        term("Working Effectively with Legacy Code", undefined, "Michael Feathers (2004). Getting untested code under test so it can change safely.", "Michael Feathers（2004）。替沒有測試的舊程式補上測試，才能安全修改。"),
        term("Accelerate", undefined, "Forsgren, Humble, Kim (2018). The research behind the DORA metrics.", "Forsgren、Humble、Kim（2018）。DORA 指標背後的研究。"),
        term("AI Engineering", undefined, "Chip Huyen (2025). Building applications on foundation models: evals, RAG, agents, fine-tuning.", "Chip Huyen（2025）。在基礎模型上做應用：評測、RAG、AI 代理與微調。"),
      ] },
    ] },
    { kind: "tools", id: "tools", title: ["Tools", "工具"], groups: [
      { id: "editor", label: ["Editors and dev environments", "編輯器與開發環境"], tools: [
        tool("Visual Studio Code", "Microsoft", "https://github.com/microsoft/vscode", "partial", "The most used code editor, with debugging, Git, remote containers and AI agents built in; MIT source, proprietary build", "使用最廣的程式碼編輯器，內建除錯、Git、遠端容器與 AI 代理；原始碼 MIT，發行版為專有授權"),
        tool("Dev Containers", "devcontainers", "https://github.com/devcontainers/cli", "open", "Define the dev environment as a container in the repo so people and agents get the same setup", "把開發環境定義成 repo 裡的容器，人與 AI 代理用同一套環境"),
      ] },
      { id: "vcs", label: ["Version control and hosting", "版本控制與程式碼託管"], tools: [
        tool("Git", "Git", "https://github.com/git/git", "open", "The version control system everyone uses", "大家都在用的版本控制"),
        tool("GitHub", "GitHub", "https://github.com", "closed", "The largest code host, with PRs, Issues, Projects boards, Actions and Copilot", "最大的程式碼託管，含 PR、Issue、Projects 看板、Actions 與 Copilot"),
        tool("GitLab", "GitLab", "https://about.gitlab.com", "partial", "Code hosting with built-in CI/CD; can be self-hosted", "內建 CI/CD 的程式碼託管，可自架"),
      ] },
      { id: "tracking", label: ["Work tracking", "工作追蹤"], tools: [
        tool("Jira", "Atlassian", "https://www.atlassian.com/software/jira", "closed", "The enterprise standard for tickets, sprints and boards", "工作單、Sprint 與看板的企業標準"),
        tool("Linear", "Linear", "https://linear.app", "closed", "Fast issue tracker popular with startups, with AI agents built in", "新創愛用的快速 issue 工具，內建 AI 代理"),
      ] },
      { id: "docs", label: ["Docs and knowledge", "文件與知識庫"], tools: [
        tool("Confluence", "Atlassian", "https://www.atlassian.com/software/confluence", "closed", "Team wiki that pairs with Jira", "團隊 wiki，與 Jira 搭配"),
        tool("Notion", "Notion", "https://www.notion.com", "closed", "Docs, wikis and databases in one place", "文件、wiki 與資料庫放在一起"),
      ] },
      { id: "testing", label: ["Specs and tests", "需求與測試"], parts: [
          { id: "unit", label: ["Unit tests", "單元測試"], tools: [
            tool("Vitest", "Vitest", "https://github.com/vitest-dev/vitest", "open", "Fast unit tests for Vite and TypeScript projects", "Vite、TypeScript 專案的快速單元測試"),
            tool("Jest", "Jest", "https://github.com/jestjs/jest", "open", "Long-standing JavaScript test runner", "老牌 JavaScript 測試框架"),
            tool("pytest", "pytest-dev", "https://github.com/pytest-dev/pytest", "open", "The standard Python test framework", "Python 的標準測試框架"),
            tool("JUnit", "JUnit", "https://github.com/junit-team/junit-framework", "open", "The standard Java test framework", "Java 的標準測試框架"),
          ] },
          { id: "integration", label: ["Integration and contract tests", "整合與契約測試"], tools: [
            tool("Testcontainers", "Testcontainers", "https://testcontainers.com/", "open", "Runs real databases or message brokers in containers for integration tests", "在容器中啟動實際的資料庫或訊息代理，供整合測試使用"),
            tool("Pact", "Pact Foundation", "https://docs.pact.io/", "open", "Checks providers against consumer-defined contracts for HTTP APIs and messages", "依使用方定義的契約，檢查提供方的 HTTP API 與訊息"),
            tool("Postman", "Postman", "https://www.postman.com", "closed", "API client for sending requests, inspecting responses and saving reusable test collections", "API 用戶端，可送請求、檢查回應，並存成可重用的測試集合"),
          ] },
          { id: "browser", label: ["Browser automation", "瀏覽器自動化"], tools: [
            tool("Playwright", "Microsoft", "https://github.com/microsoft/playwright", "open", "End-to-end browser tests across Chromium, Firefox and WebKit. AI agents drive it through playwright-cli or Playwright MCP.", "跨 Chromium、Firefox、WebKit 的端對端瀏覽器測試。AI 代理可透過 playwright-cli 或 Playwright MCP 操作。"),
          ] },
          { id: "load", label: ["Load tests", "負載測試"], tools: [
            tool("k6", "Grafana Labs", "https://github.com/grafana/k6", "open", "Load testing scripted in JavaScript", "用 JavaScript 撰寫負載測試"),
          ] },
      ] },
      { id: "diagram", label: ["Diagrams", "繪圖"], tools: [
        tool("Mermaid", "mermaid-js", "https://github.com/mermaid-js/mermaid", "open", "Flowcharts and sequence diagrams from text; GitHub and Notion render it", "用文字寫流程圖、時序圖，GitHub、Notion 直接顯示"),
        tool("PlantUML", "PlantUML", "https://github.com/plantuml/plantuml", "open", "UML diagrams from text", "用文字寫 UML 圖"),
        tool("draw.io", "draw.io", "https://github.com/jgraph/drawio", "open", "Free drag-and-drop diagrams that save as editable SVG", "免費拖拉式繪圖，可存成可再編輯的 SVG"),
      ] },
    ] },
  ],
}

export const REF_PAGES: Readonly<Record<RefPageId, RefPage>> = { devops: DEVOPS_PAGE, security: SECURITY_PAGE, engineering: ENGINEERING_PAGE }
