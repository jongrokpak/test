const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { URL } = require("node:url");
const { DatabaseSync } = require("node:sqlite");

const PORT = Number(process.env.PORT || 8787);
const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = process.env.WORKHUB_DATA_DIR || findWork24DataDir();
const DB_PATH = process.env.WORKHUB_DB || path.join(DATA_DIR, "work24_news.db");
const SLACK_CONFIG_PATH = process.env.WORKHUB_SLACK_CONFIG || path.join(DATA_DIR, "slack-config.json");
const SLACK_TOKEN_PROTECTION = "windows-dpapi-current-user";
const MAX_JSON_BODY_BYTES = 512 * 1024;
const DEFAULT_SLACK_MESSAGE_TEMPLATE = [
  ':bell: "금주의 취업 정보 모아보기"',
  "",
  "안녕하세요, **수료생 여러분!**",
  "",
  "이번 주에 확인해두면 좋을 취업 뉴스와 채용 관련 정보를 모아왔습니다.",
  "관심 있는 공고나 지원 프로그램이 있다면 링크를 눌러 자세한 내용을 확인해보세요! :point_down:",
  "",
  "{items}",
  "",
  "이번 주 취업 정보가 여러분의 다음 선택에 작은 도움이 되길 바랍니다.",
  "필요한 정보는 놓치지 말고, 괜찮아 보이는 기회는 가볍게라도 한 번 확인해보세요.",
  "",
  "여러분의 취업 준비와 새로운 도전을 항상 응원하겠습니다.",
].join("\n");
const DEFAULT_SLACK_ITEM_TEMPLATE = [
  "{index}. *[{priorityLabel}] {title}*",
  "   {category} · {region} · {source} · {date}",
  "   {url}",
].join("\n");
const SLACK_TEMPLATE_ENTER_SENTINEL = "\uE000";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml; charset=utf-8",
};

const REGION_PRIORITY_TIERS = [
  { regions: ["서울"], score: 8, adjustment: 4, reason: "지역: 서울 최우선" },
  { regions: ["경기"], score: 7, adjustment: 3, reason: "지역: 경기 우선" },
  { regions: ["인천"], score: 6, adjustment: 2, reason: "지역: 수도권 인접" },
  { regions: ["전국"], score: 5, adjustment: 1, reason: "지역: 전국 포함" },
  { regions: ["강원", "충북", "충남", "대전", "세종"], score: 5, adjustment: 1, reason: "지역: 서울 인접권" },
  { regions: ["전북", "경북", "대구"], score: 4, adjustment: 0, reason: "지역: 중거리" },
  { regions: ["광주", "전남", "경남", "울산", "부산"], score: 3, adjustment: -1, reason: "지역: 원거리" },
  { regions: ["제주"], score: 2, adjustment: -2, reason: "지역: 제주" },
  { regions: ["해외"], score: 1, adjustment: -3, reason: "지역: 해외" },
];

const DEFAULT_REGION_PRIORITY = { score: 0, adjustment: -1, reason: "지역: 미분류" };

function findWork24DataDir() {
  const desktop = path.join(process.env.USERPROFILE || "", "Desktop");
  const fallback = path.join(desktop, "취업 뉴스 크롤링");

  try {
    const entries = fs.readdirSync(desktop, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const dir = path.join(desktop, entry.name);
      const marker = path.join(dir, ".work24-news-crawler");
      const db = path.join(dir, "work24_news.db");
      if (fs.existsSync(marker) && fs.existsSync(db)) {
        return dir;
      }
    }
  } catch {
    // Fall through to the conventional path.
  }

  return fallback;
}

function json(res, statusCode, body) {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  res.end(payload);
}

function getDatabase() {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`DB file not found: ${DB_PATH}`);
  }
  return new DatabaseSync(DB_PATH, { readOnly: true });
}

function getWritableDatabase() {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`DB file not found: ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH);
  ensureSlackTables(db);
  return db;
}

function ensureSlackTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS slack_dispatches (
      dispatch_id INTEGER PRIMARY KEY AUTOINCREMENT,
      news_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      message_text TEXT NOT NULL,
      sent_at TEXT NOT NULL,
      slack_ts TEXT,
      status TEXT NOT NULL,
      error TEXT,
      FOREIGN KEY(news_id) REFERENCES work24_news(news_id)
    );

    CREATE INDEX IF NOT EXISTS idx_slack_dispatches_news_status
      ON slack_dispatches (news_id, status);
  `);
}

function getNewsRows() {
  const db = getDatabase();
  try {
    return db
      .prepare(
        `
        SELECT
          news_id,
          page,
          title,
          source,
          published_date,
          views,
          summary,
          tags,
          main_category,
          auto_tags,
          detail_url,
          list_url,
          collected_at,
          first_seen_at,
          updated_at
        FROM work24_news
        ORDER BY published_date DESC, news_id DESC
      `,
      )
      .all();
  } finally {
    db.close();
  }
}

function getRunRows() {
  const db = getDatabase();
  try {
    return db
      .prepare(
        `
        SELECT run_id, started_at, ended_at, status, pages_checked, new_rows, stopped_by_existing, message
        FROM crawl_runs
        ORDER BY run_id DESC
        LIMIT 10
      `,
      )
      .all();
  } finally {
    db.close();
  }
}

function getSlackConfig() {
  if (!fs.existsSync(SLACK_CONFIG_PATH)) {
    return emptySlackConfig();
  }
  const parsed = JSON.parse(fs.readFileSync(SLACK_CONFIG_PATH, "utf8").replace(/^\uFEFF/, ""));
  const botToken = readSlackToken(parsed);
  const config = {
    botToken,
    channelId: String(parsed.channelId || ""),
    channelName: String(parsed.channelName || ""),
    teamName: String(parsed.teamName || ""),
    teamId: String(parsed.teamId || ""),
    teamUrl: String(parsed.teamUrl || ""),
    botUser: String(parsed.botUser || ""),
    botUserId: String(parsed.botUserId || ""),
    botId: String(parsed.botId || ""),
    messageTemplate: normalizeSlackMessageTemplate(parsed.messageTemplate),
    updatedAt: String(parsed.updatedAt || ""),
  };
  if (parsed.botToken && !parsed.encryptedBotToken) {
    writeSlackConfig(config);
  } else {
    restrictFileToCurrentUser(SLACK_CONFIG_PATH);
  }
  return config;
}

function emptySlackConfig() {
  return {
    botToken: "",
    channelId: "",
    channelName: "",
    teamName: "",
    teamId: "",
    teamUrl: "",
    botUser: "",
    botUserId: "",
    botId: "",
    messageTemplate: getDefaultSlackMessageTemplate(),
    updatedAt: "",
  };
}

function saveSlackConfig(nextConfig) {
  fs.mkdirSync(path.dirname(SLACK_CONFIG_PATH), { recursive: true });
  const current = getSlackConfig();
  const botToken = String(nextConfig.botToken || "").trim() || current.botToken;
  const channelId = String(nextConfig.channelId || "").trim();
  const savedConfig = {
    botToken,
    channelId,
    channelName: String(nextConfig.channelName || current.channelName || "").trim(),
    teamName: String(nextConfig.teamName || current.teamName || "").trim(),
    teamId: String(nextConfig.teamId || current.teamId || "").trim(),
    teamUrl: String(nextConfig.teamUrl || current.teamUrl || "").trim(),
    botUser: String(nextConfig.botUser || current.botUser || "").trim(),
    botUserId: String(nextConfig.botUserId || current.botUserId || "").trim(),
    botId: String(nextConfig.botId || current.botId || "").trim(),
    messageTemplate: normalizeSlackMessageTemplate(current.messageTemplate),
    updatedAt: new Date().toISOString(),
  };

  if (!botToken) {
    throw new Error("Slack bot token is required.");
  }
  validateSlackBotToken(botToken);
  if (!channelId) {
    throw new Error("Slack channel ID is required.");
  }

  writeSlackConfig(savedConfig);
  return savedConfig;
}

function readSlackToken(parsed) {
  if (parsed.encryptedBotToken) {
    return unprotectSecret(String(parsed.encryptedBotToken));
  }
  return String(parsed.botToken || "");
}

function writeSlackConfig(config) {
  fs.mkdirSync(path.dirname(SLACK_CONFIG_PATH), { recursive: true });
  const payload = {
    version: 2,
    tokenProtection: SLACK_TOKEN_PROTECTION,
    encryptedBotToken: protectSecret(config.botToken),
    channelId: String(config.channelId || ""),
    channelName: String(config.channelName || ""),
    teamName: String(config.teamName || ""),
    teamId: String(config.teamId || ""),
    teamUrl: String(config.teamUrl || ""),
    botUser: String(config.botUser || ""),
    botUserId: String(config.botUserId || ""),
    botId: String(config.botId || ""),
    messageTemplate: normalizeSlackMessageTemplate(config.messageTemplate),
    updatedAt: String(config.updatedAt || new Date().toISOString()),
  };
  fs.writeFileSync(SLACK_CONFIG_PATH, JSON.stringify(payload, null, 2), { encoding: "utf8", mode: 0o600 });
  restrictFileToCurrentUser(SLACK_CONFIG_PATH);
}

function getDefaultSlackMessageTemplate() {
  return {
    main: DEFAULT_SLACK_MESSAGE_TEMPLATE,
    item: DEFAULT_SLACK_ITEM_TEMPLATE,
  };
}

function normalizeSlackMessageTemplate(template) {
  const defaults = getDefaultSlackMessageTemplate();
  const main = String(template?.main || defaults.main).slice(0, 8000);
  const item = String(template?.item || defaults.item).slice(0, 3000);
  return {
    main: main.includes("{items}") ? main : `${main.trim()}\n\n{items}`,
    item,
  };
}

function getSlackMessageTemplate() {
  const parsed = readSlackConfigRaw();
  return normalizeSlackMessageTemplate(parsed.messageTemplate);
}

function readSlackConfigRaw() {
  if (!fs.existsSync(SLACK_CONFIG_PATH)) return {};
  return JSON.parse(fs.readFileSync(SLACK_CONFIG_PATH, "utf8").replace(/^\uFEFF/, ""));
}

function saveSlackMessageTemplate(nextTemplate) {
  fs.mkdirSync(path.dirname(SLACK_CONFIG_PATH), { recursive: true });
  let parsed = readSlackConfigRaw();
  if (parsed.botToken && !parsed.encryptedBotToken) {
    getSlackConfig();
    parsed = readSlackConfigRaw();
  }
  parsed.version = parsed.version || 2;
  parsed.messageTemplate = normalizeSlackMessageTemplate(nextTemplate);
  parsed.updatedAt = new Date().toISOString();
  fs.writeFileSync(SLACK_CONFIG_PATH, JSON.stringify(parsed, null, 2), { encoding: "utf8", mode: 0o600 });
  restrictFileToCurrentUser(SLACK_CONFIG_PATH);
  return parsed.messageTemplate;
}

function protectSecret(secret) {
  return runDpapi("protect", Buffer.from(String(secret || ""), "utf8")).toString("base64");
}

function unprotectSecret(encryptedValue) {
  return runDpapi("unprotect", Buffer.from(String(encryptedValue || ""), "base64")).toString("utf8");
}

function runDpapi(mode, bytes) {
  if (process.platform !== "win32") {
    throw new Error("Slack token encryption requires Windows DPAPI.");
  }
  const script = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$inputJson = [Console]::In.ReadToEnd() | ConvertFrom-Json
$bytes = [Convert]::FromBase64String($inputJson.value)
$scope = [System.Security.Cryptography.DataProtectionScope]::CurrentUser
if ($inputJson.mode -eq 'protect') {
  $result = [System.Security.Cryptography.ProtectedData]::Protect($bytes, $null, $scope)
} else {
  $result = [System.Security.Cryptography.ProtectedData]::Unprotect($bytes, $null, $scope)
}
[Console]::Out.Write([Convert]::ToBase64String($result))
`;
  const result = spawnSync("powershell.exe", [
    "-NoProfile",
    "-NonInteractive",
    "-ExecutionPolicy",
    "Bypass",
    "-Command",
    script,
  ], {
    input: JSON.stringify({ mode, value: bytes.toString("base64") }),
    encoding: "utf8",
    windowsHide: true,
    timeout: 15000,
    maxBuffer: 1024 * 1024,
  });

  if (result.error) {
    throw new Error(`Slack token encryption failed: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error("Slack token encryption failed. Windows DPAPI could not process the token.");
  }
  return Buffer.from(String(result.stdout || "").trim(), "base64");
}

function restrictFileToCurrentUser(filePath) {
  try {
    fs.chmodSync(filePath, 0o600);
  } catch {
    // Windows ACL is applied below; chmod is best-effort on Windows.
  }
  if (process.platform !== "win32") return;

  const sid = getCurrentUserSid();
  if (!sid) return;
  const result = spawnSync("icacls.exe", [
    filePath,
    "/inheritance:r",
    "/grant:r",
    `*${sid}:F`,
    "/remove:g",
    "*S-1-1-0",
    "*S-1-5-11",
    "*S-1-5-32-545",
    "*S-1-5-18",
    "*S-1-5-32-544",
  ], {
    encoding: "utf8",
    windowsHide: true,
    timeout: 15000,
    maxBuffer: 1024 * 1024,
  });

  if (result.error || result.status !== 0) {
    console.warn("Slack config permission hardening skipped.");
  }
}

function getCurrentUserSid() {
  const result = spawnSync("whoami.exe", ["/user", "/fo", "csv", "/nh"], {
    encoding: "utf8",
    windowsHide: true,
    timeout: 10000,
    maxBuffer: 128 * 1024,
  });
  if (result.error || result.status !== 0) return "";
  const line = String(result.stdout || "").trim();
  const match = line.match(/"([^"]+)","([^"]+)"/);
  if (match) return match[2];
  const parts = line.split(",");
  return String(parts[1] || "").replace(/^"|"$/g, "").trim();
}

function maskToken(token) {
  if (!token) return "";
  if (token.length <= 12) return "********";
  return `${token.slice(0, 6)}...${token.slice(-4)}`;
}

function priorityFor(row, region = detectRegion(row)) {
  const text = [row.title, row.summary, row.tags, row.main_category, row.auto_tags]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const category = row.main_category || "";
  let score = 20;
  let label = "낮음";
  let reason = "참고성 뉴스";

  if (category === "채용공고") {
    score = 100;
    label = "최우선";
    reason = "직접 채용/모집 공고";
  } else if (category === "채용박람회/채용행사") {
    score = 92;
    label = "매우 높음";
    reason = "현장 채용 행사";
  } else if (category === "인턴/일경험") {
    score = 84;
    label = "높음";
    reason = "인턴/일경험 모집";
  } else if (category === "공공일자리/지자체사업") {
    score = 76;
    label = "높음";
    reason = "공공 일자리 사업";
  } else if (category === "교육/훈련") {
    score = text.includes("채용연계") || text.includes("채용 연계") ? 70 : 58;
    label = score >= 70 ? "높음" : "보통";
    reason = score >= 70 ? "채용 연계 교육" : "교육/훈련 정보";
  } else if (category === "취업지원/상담") {
    score = 54;
    label = "보통";
    reason = "취업지원/상담 정보";
  } else if (category === "정책/지원금/수당") {
    score = 46;
    label = "보통";
    reason = "정책/지원금 정보";
  } else if (category === "기업/산업동향") {
    score = 34;
    label = "낮음";
    reason = "기업/산업 동향";
  }

  if (text.includes("채용") && score < 72) score += 8;
  if (text.includes("모집") && score < 80) score += 6;
  if (text.includes("공개채용") || text.includes("공채") || text.includes("신입")) score = Math.max(score, 94);
  if (text.includes("인턴") && score < 86) score = Math.max(score, 84);

  const regionPriority = regionPriorityFor(region);
  score = clamp(score + regionPriority.adjustment, 1, 100);
  label = priorityLabelFor(score);
  reason = regionPriority.reason ? `${reason} · ${regionPriority.reason}` : reason;

  return {
    score,
    label,
    reason,
    regionPriorityScore: regionPriority.score,
    regionPriorityReason: regionPriority.reason,
  };
}

function enrich(row) {
  const region = detectRegion(row);
  const priority = priorityFor(row, region);
  return {
    ...row,
    region,
    priority_score: priority.score,
    priority_label: priority.label,
    priority_reason: priority.reason,
    region_priority_score: priority.regionPriorityScore,
    region_priority_reason: priority.regionPriorityReason,
  };
}

function priorityLabelFor(score) {
  if (score >= 94) return "최우선";
  if (score >= 88) return "매우 높음";
  if (score >= 70) return "높음";
  if (score >= 45) return "보통";
  return "낮음";
}

function regionPriorityFor(region) {
  const matched = REGION_PRIORITY_TIERS.find((tier) => tier.regions.includes(region));
  return matched || DEFAULT_REGION_PRIORITY;
}

function comparePriorityDesc(a, b) {
  return (
    b.priority_score - a.priority_score ||
    (b.region_priority_score || 0) - (a.region_priority_score || 0) ||
    compareDateDesc(a, b)
  );
}

function sortSlackRows(rows, sort) {
  const safeSort = sort === "date" ? "date" : "priority";
  return [...rows].sort(safeSort === "date" ? compareDateDesc : comparePriorityDesc);
}

function detectRegion(row) {
  const text = [row.title, row.summary, row.source, row.tags]
    .filter(Boolean)
    .join(" ");
  const normalized = text.replace(/\s+/g, " ");
  const explicitRegion = detectExplicitRegion(normalized);
  if (explicitRegion) return explicitRegion;

  const regions = [
    { name: "서울", terms: ["서울", "서울시", "서울특별시", "종로구", "중구", "용산구", "성동구", "광진구", "동대문구", "중랑구", "성북구", "강북구", "도봉구", "노원구", "은평구", "서대문구", "마포구", "양천구", "강서구", "구로구", "금천구", "영등포구", "동작구", "관악구", "서초구", "강남구", "송파구", "강동구"] },
    { name: "경기", terms: ["경기", "경기도", "수원", "수원시", "성남", "성남시", "고양", "고양시", "용인", "용인시", "부천", "부천시", "화성", "화성시", "안산", "안산시", "남양주", "남양주시", "안양", "안양시", "평택", "평택시", "의정부", "의정부시", "파주", "파주시", "김포", "김포시", "광명", "광명시", "경기 광주", "경기도 광주", "경기광주", "군포", "군포시", "하남", "하남시", "오산", "오산시", "양주", "양주시", "이천", "이천시", "구리", "구리시", "안성", "안성시", "포천", "포천시", "의왕", "의왕시", "여주", "여주시", "동두천", "동두천시", "과천", "과천시", "양평", "양평군", "가평", "가평군", "연천", "연천군", "시흥", "시흥시"] },
    { name: "인천", terms: ["인천", "인천시", "인천광역시"] },
    { name: "부산", terms: ["부산", "부산시", "부산광역시"] },
    { name: "대구", terms: ["대구", "대구시", "대구광역시"] },
    { name: "광주", terms: ["광주", "광주시", "광주광역시", "광주·전남", "광주 전남"] },
    { name: "대전", terms: ["대전", "대전시", "대전광역시"] },
    { name: "울산", terms: ["울산", "울산시", "울산광역시"] },
    { name: "세종", terms: ["세종", "세종시", "세종특별자치시"] },
    { name: "강원", terms: ["강원", "강원도", "강릉", "강릉시", "고성군"] },
    { name: "충북", terms: ["충북", "충청북도", "청주", "청주시", "충주시", "충주"] },
    { name: "충남", terms: ["충남", "충청남도", "서산", "서산시", "예산", "예산군"] },
    { name: "전북", terms: ["전북", "전라북도", "익산", "익산시"] },
    { name: "전남", terms: ["전남", "전라남도", "구례", "구례군", "호남"] },
    { name: "경북", terms: ["경북", "경상북도", "경주", "경주시"] },
    { name: "경남", terms: ["경남", "경상남도", "남해", "남해군"] },
    { name: "제주", terms: ["제주", "제주도", "제주특별자치도", "서귀포", "서귀포시"] },
    { name: "전국", terms: ["전국", "전국적", "전국으로"] },
    { name: "해외", terms: ["해외", "국제기구", "파견", "koica", "gcf"] },
  ];

  for (const region of regions) {
    if (region.terms.some((term) => normalized.includes(term))) {
      return region.name;
    }
  }

  return "미분류";
}

function detectExplicitRegion(normalized) {
  const regions = [
    { name: "서울", terms: ["서울", "서울시", "서울특별시"] },
    { name: "경기", terms: ["경기", "경기도"] },
    { name: "인천", terms: ["인천", "인천시", "인천광역시"] },
    { name: "부산", terms: ["부산", "부산시", "부산광역시"] },
    { name: "대구", terms: ["대구", "대구시", "대구광역시"] },
    { name: "광주", terms: ["광주", "광주시", "광주광역시", "광주·전남", "광주 전남"] },
    { name: "대전", terms: ["대전", "대전시", "대전광역시"] },
    { name: "울산", terms: ["울산", "울산시", "울산광역시"] },
    { name: "세종", terms: ["세종", "세종시", "세종특별자치시"] },
    { name: "강원", terms: ["강원", "강원도"] },
    { name: "충북", terms: ["충북", "충청북도"] },
    { name: "충남", terms: ["충남", "충청남도"] },
    { name: "전북", terms: ["전북", "전라북도"] },
    { name: "전남", terms: ["전남", "전라남도"] },
    { name: "경북", terms: ["경북", "경상북도"] },
    { name: "경남", terms: ["경남", "경상남도"] },
    { name: "제주", terms: ["제주", "제주도", "제주특별자치도"] },
    { name: "전국", terms: ["전국", "전국적", "전국으로"] },
    { name: "해외", terms: ["해외", "국제기구", "koica", "gcf"] },
  ];

  const matched = regions.find((region) => region.terms.some((term) => normalized.includes(term)));
  return matched?.name || "";
}

function filterNews(rows, searchParams) {
  const query = (searchParams.get("q") || "").trim().toLowerCase();
  const category = searchParams.get("category") || "all";
  const region = searchParams.get("region") || "all";
  const priority = searchParams.get("priority") || "all";
  const sort = searchParams.get("sort") || "priority";
  const limit = clamp(Number(searchParams.get("limit") || 200), 1, 500);
  const offset = clamp(Number(searchParams.get("offset") || 0), 0, 100000);

  let filtered = rows.map(enrich);

  if (query) {
    filtered = filtered.filter((row) =>
      [row.title, row.summary, row.source, row.tags, row.main_category, row.auto_tags]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }

  if (category !== "all") {
    filtered = filtered.filter((row) => row.main_category === category);
  }

  if (region !== "all") {
    filtered = filtered.filter((row) => row.region === region);
  }

  if (priority !== "all") {
    const minimum = Number(priority);
    filtered = filtered.filter((row) => row.priority_score >= minimum);
  }

  filtered.sort((a, b) => {
    if (sort === "date") {
      return compareDateDesc(a, b);
    }
    if (sort === "category") {
      return String(a.main_category).localeCompare(String(b.main_category), "ko") || compareDateDesc(a, b);
    }
    return comparePriorityDesc(a, b);
  });

  return {
    total: filtered.length,
    rows: filtered.slice(offset, offset + limit),
  };
}

function getSlackCandidates(searchParams) {
  const minPriority = clamp(Number(searchParams.get("minPriority") || 0), 0, 100);
  const limitParam = searchParams.get("limit") || "all";
  const limit = limitParam === "all" ? null : clamp(Number(limitParam || 200), 1, 1000);
  const region = searchParams.get("region") || "all";
  const sort = searchParams.get("sort") || "priority";
  const unsentOnly = (searchParams.get("unsentOnly") || "true") !== "false";
  const rows = getNewsRows().map(enrich);
  const sentMap = getSentDispatchMap();
  const filteredRows = sortSlackRows(filterCandidateRows(rows, { minPriority, region, unsentOnly, sentMap }), sort);

  return (limit ? filteredRows.slice(0, limit) : filteredRows)
    .map((row) => withSlackSent(row, sentMap));
}

function getTodayCandidateDigest(searchParams, sourceRows) {
  const minPriority = clamp(Number(searchParams.get("minPriority") || 70), 1, 100);
  const limit = clamp(Number(searchParams.get("limit") || 6), 1, 12);
  const region = searchParams.get("region") || "all";
  const today = getKoreaDateKey();
  const sentMap = getSentDispatchMap();
  const candidates = filterCandidateRows(sourceRows.map(enrich), {
    minPriority,
    region,
    unsentOnly: true,
    sentMap,
  }).sort(comparePriorityDesc);

  let displayDate = today;
  let visibleRows = candidates.filter((row) => dateKey(row.published_date) === today);
  let usedFallbackDate = false;

  if (visibleRows.length === 0 && candidates.length > 0) {
    displayDate = dateKey(candidates[0].published_date);
    visibleRows = candidates.filter((row) => dateKey(row.published_date) === displayDate);
    usedFallbackDate = displayDate !== today;
  }

  const decoratedRows = visibleRows.map((row) => withSlackSent(row, sentMap));

  return {
    today,
    displayDate,
    usedFallbackDate,
    minPriority,
    totalUnsentHigh: candidates.length,
    total: decoratedRows.length,
    directCount: decoratedRows.filter((row) => row.priority_score >= 94).length,
    highCount: decoratedRows.filter((row) => row.priority_score >= 88).length,
    rows: decoratedRows.slice(0, limit),
    regions: summarizeBy(decoratedRows, (row) => row.region || "미분류").slice(0, 4),
    categories: summarizeBy(decoratedRows, (row) => row.main_category || "미분류").slice(0, 4),
  };
}

function filterCandidateRows(rows, { minPriority, region, unsentOnly, sentMap }) {
  return rows
    .filter((row) => row.priority_score >= minPriority)
    .filter((row) => region === "all" || row.region === region)
    .filter((row) => !unsentOnly || !sentMap.has(row.news_id));
}

function withSlackSent(row, sentMap) {
  const sent = sentMap.get(row.news_id);
  return {
    ...row,
    slack_sent: Boolean(sent),
    slack_sent_at: sent?.sent_at || "",
    slack_sent_channel: sent?.channel_id || "",
  };
}

function summarizeBy(rows, getName) {
  const counts = new Map();
  for (const row of rows) {
    const name = getName(row);
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ko"));
}

function getKoreaDateKey() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function dateKey(value) {
  const normalized = String(value || "").replace(/[./]/g, "-");
  const match = normalized.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return "";
  return [match[1], match[2].padStart(2, "0"), match[3].padStart(2, "0")].join("-");
}

function getSentNewsIds() {
  return new Set(getSentDispatchMap().keys());
}

function getSentDispatchMap() {
  const db = getWritableDatabase();
  try {
    const sent = new Map();
    const rows = db
      .prepare(
        `
        SELECT news_id, channel_id, sent_at
        FROM slack_dispatches
        WHERE status = 'sent'
        ORDER BY sent_at DESC, dispatch_id DESC
      `,
      )
      .all();

    for (const row of rows) {
      if (!sent.has(row.news_id)) {
        sent.set(row.news_id, row);
      }
    }
    return sent;
  } finally {
    db.close();
  }
}

function getNewsByIds(ids) {
  if (!ids.length) return [];
  const rows = getNewsRows().map(enrich);
  const wanted = new Set(ids);
  return rows.filter((row) => wanted.has(row.news_id));
}

function buildSlackMessage(rows, sort = "priority") {
  const sorted = sortSlackRows(rows, sort);
  const template = getSlackMessageTemplate();
  const items = sorted
    .map((row, index) => renderSlackTemplate(template.item, getSlackItemTemplateValues(row, index), { trimBlankLines: true }))
    .filter(Boolean)
    .join("\n");

  return renderSlackTemplate(template.main, {
    count: String(sorted.length),
    items,
    today: new Date().toISOString().slice(0, 10),
    enter: SLACK_TEMPLATE_ENTER_SENTINEL,
  }).trim();
}

function getSlackItemTemplateValues(row, index) {
  return {
    index: String(index + 1),
    priorityLabel: escapeSlack(row.priority_label || "우선"),
    priorityScore: escapeSlack(row.priority_score || ""),
    title: escapeSlack(row.title || "(제목 없음)"),
    category: escapeSlack(row.main_category || "미분류"),
    region: escapeSlack(row.region || "미분류"),
    source: escapeSlack(row.source || "-"),
    date: escapeSlack(row.published_date || "-"),
    url: escapeSlack(row.detail_url || ""),
    summary: escapeSlack(row.summary || ""),
    tags: escapeSlack(row.auto_tags || row.tags || ""),
    enter: SLACK_TEMPLATE_ENTER_SENTINEL,
  };
}

function renderSlackTemplate(template, values, options = {}) {
  const rendered = String(template || "").replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match,
  );
  const output = options.trimBlankLines
    ? rendered
      .split(/\r?\n/)
      .filter((line) => line.trim())
      .join("\n")
    : rendered;
  return output.replaceAll(SLACK_TEMPLATE_ENTER_SENTINEL, "\n");
}

function escapeSlack(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function callSlackApi(endpoint, { botToken, method = "POST", body = {}, params = {} }) {
  validateSlackBotToken(botToken);

  const url = new URL(`https://slack.com/api/${endpoint}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${botToken}`,
        Accept: "application/json",
        ...(method === "GET" ? {} : { "Content-Type": "application/json; charset=utf-8" }),
      },
      body: method === "GET" ? undefined : JSON.stringify(body),
    });
  } catch (networkError) {
    const error = new Error("Slack 서버에 연결하지 못했습니다. 인터넷/VPN/회사 보안 프로그램에서 slack.com 접속이 막혔는지 확인해주세요.");
    error.slackCode = "network_error";
    error.detail = networkError.message;
    throw error;
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok) {
    const error = new Error(describeSlackError(endpoint, payload, response.status));
    error.slackCode = payload?.error || "";
    error.neededScope = payload?.needed || "";
    throw error;
  }
  return payload;
}

function validateSlackBotToken(botToken) {
  const value = String(botToken || "").trim();
  if (!value) {
    const error = new Error("Slack Bot Token을 먼저 입력해주세요.");
    error.slackCode = "missing_token";
    throw error;
  }
  if (value.startsWith("xoxp-")) {
    const error = new Error("User OAuth Token이 아니라 Bot User OAuth Token을 넣어야 합니다. Slack 앱의 OAuth & Permissions에서 xoxb-로 시작하는 토큰을 복사해주세요.");
    error.slackCode = "wrong_token_type";
    throw error;
  }
  if (value.startsWith("xapp-")) {
    const error = new Error("App-Level Token이 아니라 Bot User OAuth Token을 넣어야 합니다. xoxb-로 시작하는 토큰을 사용해주세요.");
    error.slackCode = "wrong_token_type";
    throw error;
  }
  if (!value.startsWith("xoxb-")) {
    const error = new Error("Bot User OAuth Token 형식이 아닙니다. xoxb-로 시작하는 토큰을 넣어주세요.");
    error.slackCode = "wrong_token_type";
    throw error;
  }
}

function describeSlackError(endpoint, payload, statusCode) {
  const code = payload?.error || `http_${statusCode}`;
  if (code === "invalid_auth") return "Slack Bot Token이 유효하지 않습니다. 권한 추가 후 Reinstall to Workspace로 새로 발급된 xoxb- 토큰인지 확인해주세요.";
  if (code === "not_authed") return "Slack Bot Token을 입력해주세요.";
  if (code === "not_allowed_token_type") return "이 Slack API에는 Bot User OAuth Token이 필요합니다. xoxb-로 시작하는 토큰을 넣어주세요.";
  if (code === "missing_scope") {
    const needed = payload?.needed ? ` 필요한 권한: ${payload.needed}.` : "";
    return `Slack 권한이 부족합니다.${needed} 권한 추가 후 Reinstall to Workspace를 다시 눌러주세요.`;
  }
  if (code === "no_permission" || code === "not_in_channel") {
    return "봇이 해당 채널에 들어가 있지 않거나 발송 권한이 없습니다. 채널에 봇을 초대해주세요.";
  }
  return `${endpoint} 실패: ${code}`;
}

async function inspectSlackConnection(botToken) {
  const auth = await callSlackApi("auth.test", { botToken });
  const channelResult = await listSlackChannels(botToken);
  return {
    workspace: {
      id: String(auth.team_id || ""),
      name: String(auth.team || ""),
      url: String(auth.url || ""),
    },
    bot: {
      id: String(auth.bot_id || ""),
      userId: String(auth.user_id || ""),
      name: String(auth.user || "bot"),
    },
    channels: channelResult.channels,
    warnings: channelResult.warnings,
  };
}

async function listSlackChannels(botToken) {
  const channelsById = new Map();
  const warnings = [];

  for (const type of ["public_channel", "private_channel"]) {
    try {
      const channels = await fetchSlackChannelsByType(botToken, type);
      for (const channel of channels) {
        channelsById.set(channel.id, channel);
      }
    } catch (error) {
      if (type === "private_channel" && error.slackCode === "missing_scope") {
        warnings.push("비공개 채널을 보려면 groups:read 권한이 필요합니다.");
        continue;
      }
      if (type === "public_channel" && error.slackCode === "missing_scope") {
        throw new Error("공개 채널을 보려면 channels:read 권한이 필요합니다.");
      }
      throw error;
    }
  }

  return {
    channels: [...channelsById.values()].sort((a, b) =>
      Number(b.isMember) - Number(a.isMember) ||
      Number(b.isGeneral) - Number(a.isGeneral) ||
      a.name.localeCompare(b.name, "ko"),
    ),
    warnings,
  };
}

async function fetchSlackChannelsByType(botToken, type) {
  const channels = [];
  let cursor = "";

  do {
    const payload = await callSlackApi("conversations.list", {
      botToken,
      method: "GET",
      params: {
        cursor,
        exclude_archived: "true",
        limit: "200",
        types: type,
      },
    });

    for (const channel of payload.channels || []) {
      if (!channel?.id || !channel?.name || channel.is_archived) continue;
      const name = String(channel.name_normalized || channel.name);
      channels.push({
        id: String(channel.id),
        name,
        isPrivate: Boolean(channel.is_private),
        isMember: Boolean(channel.is_member),
        isGeneral: Boolean(channel.is_general),
        memberCount: Number.isFinite(Number(channel.num_members)) ? Number(channel.num_members) : null,
      });
    }

    cursor = String(payload.response_metadata?.next_cursor || "");
  } while (cursor);

  return channels;
}

async function postSlackMessage({ botToken, channelId, text }) {
  const response = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${botToken}`,
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify({
      channel: channelId,
      text,
      mrkdwn: true,
      unfurl_links: false,
      unfurl_media: false,
    }),
  });

  const payload = await response.json();
  if (!response.ok || !payload.ok) {
    throw new Error(describeSlackError("chat.postMessage", payload, response.status));
  }
  return payload;
}

function recordSlackDispatches({ rows, channelId, messageText, slackTs, status, error }) {
  const db = getWritableDatabase();
  try {
    const stmt = db.prepare(`
      INSERT INTO slack_dispatches (news_id, channel_id, message_text, sent_at, slack_ts, status, error)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const now = new Date().toISOString();
    db.exec("BEGIN");
    try {
      for (const row of rows) {
        stmt.run(row.news_id, channelId, messageText, now, slackTs || "", status, error || "");
      }
      db.exec("COMMIT");
    } catch (dispatchError) {
      db.exec("ROLLBACK");
      throw dispatchError;
    }
  } finally {
    db.close();
  }
}

function compareDateDesc(a, b) {
  return String(b.published_date || "").localeCompare(String(a.published_date || "")) ||
    String(b.news_id || "").localeCompare(String(a.news_id || ""));
}

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function stats(rows) {
  const enriched = rows.map(enrich);
  const byCategory = new Map();
  const byRegion = new Map();
  const byPriority = new Map();
  let highPriority = 0;

  for (const row of enriched) {
    byCategory.set(row.main_category || "미분류", (byCategory.get(row.main_category || "미분류") || 0) + 1);
    byRegion.set(row.region || "미분류", (byRegion.get(row.region || "미분류") || 0) + 1);
    byPriority.set(row.priority_label, (byPriority.get(row.priority_label) || 0) + 1);
    if (row.priority_score >= 70) highPriority += 1;
  }

  return {
    total: rows.length,
    highPriority,
    latestDate: enriched[0]?.published_date || "",
    categories: [...byCategory.entries()].map(([name, count]) => ({ name, count })),
    regions: [...byRegion.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ko")),
    priorities: [...byPriority.entries()].map(([name, count]) => ({ name, count })),
    recentRuns: getRunRows(),
  };
}

async function readJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_JSON_BODY_BYTES) {
      throw new Error("Request body is too large.");
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : {};
}

function isTrustedLocalRequest(req) {
  const origin = req.headers.origin || "";
  const referer = req.headers.referer || "";
  if (!origin && !referer) return true;
  return isTrustedLocalUrl(origin) && (!referer || isTrustedLocalUrl(referer));
}

function isTrustedLocalUrl(value) {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.replace(/^\[|\]$/g, "");
    const isLocalHost = host === "127.0.0.1" || host === "localhost" || host === "::1";
    const isSamePort = !parsed.port || Number(parsed.port) === PORT;
    return parsed.protocol === "http:" && isLocalHost && isSamePort;
  } catch {
    return false;
  }
}

async function handleSlackApi(req, res, url) {
  try {
    if (req.method !== "GET" && !isTrustedLocalRequest(req)) {
      json(res, 403, { error: "허용되지 않은 요청 출처입니다." });
      return;
    }

    if (url.pathname === "/api/slack/config" && req.method === "GET") {
      const config = getSlackConfig();
      json(res, 200, {
        configured: Boolean(config.botToken && config.channelId),
        channelId: config.channelId,
        channelName: config.channelName,
        teamName: config.teamName,
        teamId: config.teamId,
        teamUrl: config.teamUrl,
        botUser: config.botUser,
        botUserId: config.botUserId,
        botId: config.botId,
        maskedToken: maskToken(config.botToken),
      });
      return;
    }

    if (url.pathname === "/api/slack/config" && req.method === "POST") {
      const body = await readJsonBody(req);
      const config = saveSlackConfig(body);
      json(res, 200, {
        configured: true,
        channelId: config.channelId,
        channelName: config.channelName,
        teamName: config.teamName,
        teamId: config.teamId,
        teamUrl: config.teamUrl,
        botUser: config.botUser,
        botUserId: config.botUserId,
        botId: config.botId,
        maskedToken: maskToken(config.botToken),
      });
      return;
    }

    if (url.pathname === "/api/slack/template" && req.method === "GET") {
      json(res, 200, { template: getSlackMessageTemplate(), defaults: getDefaultSlackMessageTemplate() });
      return;
    }

    if (url.pathname === "/api/slack/template" && req.method === "POST") {
      const body = await readJsonBody(req);
      const template = saveSlackMessageTemplate(body.template || body);
      json(res, 200, { template, defaults: getDefaultSlackMessageTemplate() });
      return;
    }

    if (url.pathname === "/api/slack/inspect" && req.method === "POST") {
      const body = await readJsonBody(req);
      const savedConfig = getSlackConfig();
      const botToken = String(body.botToken || "").trim() || savedConfig.botToken;
      if (!botToken) {
        json(res, 400, { error: "Slack Bot Token을 먼저 입력해주세요." });
        return;
      }

      const inspection = await inspectSlackConnection(botToken);
      json(res, 200, inspection);
      return;
    }

    if (url.pathname === "/api/slack/candidates" && req.method === "GET") {
      const rows = getSlackCandidates(url.searchParams);
      json(res, 200, { rows, total: rows.length });
      return;
    }

    if (url.pathname === "/api/slack/draft" && req.method === "POST") {
      const body = await readJsonBody(req);
      const ids = Array.isArray(body.newsIds) ? body.newsIds.map(String) : [];
      const sort = body.sort === "date" ? "date" : "priority";
      const rows = getNewsByIds(ids);
      json(res, 200, { rows: sortSlackRows(rows, sort), text: buildSlackMessage(rows, sort) });
      return;
    }

    if (url.pathname === "/api/slack/send" && req.method === "POST") {
      const body = await readJsonBody(req);
      if (body.confirm !== true) {
        json(res, 400, { error: "confirm must be true before sending." });
        return;
      }

      const config = getSlackConfig();
      if (!config.botToken || !config.channelId) {
        json(res, 400, { error: "Slack config is missing." });
        return;
      }

      const ids = Array.isArray(body.newsIds) ? body.newsIds.map(String) : [];
      const rows = getNewsByIds(ids);
      if (rows.length === 0) {
        json(res, 400, { error: "No selected news rows." });
        return;
      }

      const customMessage = String(body.messageText || "").trim();
      const sort = body.sort === "date" ? "date" : "priority";
      const text = customMessage || buildSlackMessage(rows, sort);
      if (text.length > 12000) {
        json(res, 400, { error: "Slack message is too long. Please shorten it under 12,000 characters." });
        return;
      }

      try {
        const slack = await postSlackMessage({ botToken: config.botToken, channelId: config.channelId, text });
        recordSlackDispatches({
          rows,
          channelId: config.channelId,
          messageText: text,
          slackTs: slack.ts,
          status: "sent",
        });
        json(res, 200, { ok: true, sent: rows.length, ts: slack.ts });
      } catch (error) {
        recordSlackDispatches({
          rows,
          channelId: config.channelId,
          messageText: text,
          status: "error",
          error: error.message,
        });
        json(res, 502, { error: error.message });
      }
      return;
    }

    json(res, 404, { error: "Slack API not found" });
  } catch (error) {
    json(res, 500, {
      error: error.message,
      code: error.slackCode || "",
      neededScope: error.neededScope || "",
      detail: error.detail || "",
    });
  }
}

function handleApi(req, res, url) {
  try {
    if (url.pathname.startsWith("/api/slack/")) {
      handleSlackApi(req, res, url);
      return;
    }

    const rows = getNewsRows();
    if (url.pathname === "/api/today-candidates") {
      json(res, 200, getTodayCandidateDigest(url.searchParams, rows));
      return;
    }
    if (url.pathname === "/api/news") {
      json(res, 200, filterNews(rows, url.searchParams));
      return;
    }
    if (url.pathname === "/api/stats") {
      json(res, 200, stats(rows));
      return;
    }
    if (url.pathname === "/api/health") {
      json(res, 200, { ok: true, dbPath: DB_PATH, newsCount: rows.length });
      return;
    }
    json(res, 404, { error: "API not found" });
  } catch (error) {
    json(res, 500, { error: error.message });
  }
}

function serveStatic(req, res, url) {
  const requested = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const resolved = path.normalize(path.join(PUBLIC_DIR, requested));

  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(resolved, (error, data) => {
    if (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    res.writeHead(200, {
      "Content-Type": MIME_TYPES[path.extname(resolved)] || "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Security-Policy": "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (url.pathname.startsWith("/api/")) {
    handleApi(req, res, url);
    return;
  }
  serveStatic(req, res, url);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Local Work Hub running at http://127.0.0.1:${PORT}`);
  console.log(`DB: ${DB_PATH}`);
});
