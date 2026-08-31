const state = {
  stats: null,
  categories: [],
  query: "",
  category: "all",
  region: "all",
  priority: "all",
  sort: "priority",
  activeTab: "news",
  todayCandidates: null,
  slack: {
    configured: false,
    channelId: "",
    savedChannelId: "",
    channelName: "",
    workspaceName: "",
    workspaceUrl: "",
    botUser: "",
    maskedToken: "",
    tokenDirty: false,
    channels: [],
    channelWarnings: [],
    template: null,
    templateDefaults: null,
    candidates: [],
    selectedIds: new Set(),
    minPriority: "0",
    region: "all",
    sort: "priority",
    limit: "all",
    includeSent: false,
    loaded: false,
  },
};

const TAB_NAMES = new Set(["news", "slack", "tools", "test"]);
const TAB_TITLES = {
  news: "취업뉴스",
  slack: "슬랙 메시지 발송",
  tools: "편의 기능",
  test: "TEST",
};

const SLACK_EMOJIS = {
  bell: { glyph: "🔔", label: "알림" },
  loudspeaker: { glyph: "📢", label: "공지" },
  point_right: { glyph: "👉", label: "자세히" },
  point_down: { glyph: "👇", label: "아래 확인" },
  rocket: { glyph: "🚀", label: "채용" },
  bulb: { glyph: "💡", label: "정보" },
  round_pushpin: { glyph: "📍", label: "위치" },
  bank: { glyph: "🏦", label: "금융" },
  computer: { glyph: "💻", label: "IT" },
  chart_with_upwards_trend: { glyph: "📈", label: "트렌드" },
};

const elements = {
  navItems: document.querySelectorAll(".nav-item[data-tab]"),
  tabViews: document.querySelectorAll(".tab-view"),
  pageTitle: document.querySelector(".topbar h1"),
  dbStatus: document.querySelector("#dbStatus"),
  lastRun: document.querySelector("#lastRun"),
  totalCount: document.querySelector("#totalCount"),
  highCount: document.querySelector("#highCount"),
  latestDate: document.querySelector("#latestDate"),
  searchInput: document.querySelector("#searchInput"),
  categorySelect: document.querySelector("#categorySelect"),
  regionSelect: document.querySelector("#regionSelect"),
  prioritySelect: document.querySelector("#prioritySelect"),
  sortSelect: document.querySelector("#sortSelect"),
  resultSummary: document.querySelector("#resultSummary"),
  newsList: document.querySelector("#newsList"),
  todayCandidateSummary: document.querySelector("#todayCandidateSummary"),
  todayCandidateCount: document.querySelector("#todayCandidateCount"),
  todayDirectCount: document.querySelector("#todayDirectCount"),
  todayCandidateDate: document.querySelector("#todayCandidateDate"),
  todayCandidateList: document.querySelector("#todayCandidateList"),
  openTodaySlackButton: document.querySelector("#openTodaySlackButton"),
  focusTodayListButton: document.querySelector("#focusTodayListButton"),
  categoryBreakdown: document.querySelector("#categoryBreakdown"),
  regionBreakdown: document.querySelector("#regionBreakdown"),
  refreshButton: document.querySelector("#refreshButton"),
  slackSummary: document.querySelector("#slackSummary"),
  reloadSlackButton: document.querySelector("#reloadSlackButton"),
  selectAllSlackCandidatesButton: document.querySelector("#selectAllSlackCandidatesButton"),
  clearSlackCandidatesButton: document.querySelector("#clearSlackCandidatesButton"),
  slackMinPriority: document.querySelector("#slackMinPriority"),
  slackRegion: document.querySelector("#slackRegion"),
  slackSort: document.querySelector("#slackSort"),
  slackLimit: document.querySelector("#slackLimit"),
  slackIncludeSent: document.querySelector("#slackIncludeSent"),
  slackCandidates: document.querySelector("#slackCandidates"),
  slackToken: document.querySelector("#slackToken"),
  slackChannel: document.querySelector("#slackChannel"),
  slackChannelSelect: document.querySelector("#slackChannelSelect"),
  loadSlackChannels: document.querySelector("#loadSlackChannels"),
  slackWorkspaceInfo: document.querySelector("#slackWorkspaceInfo"),
  saveSlackConfig: document.querySelector("#saveSlackConfig"),
  slackConfigStatus: document.querySelector("#slackConfigStatus"),
  slackTemplateMain: document.querySelector("#slackTemplateMain"),
  slackTemplateItem: document.querySelector("#slackTemplateItem"),
  saveSlackTemplateButton: document.querySelector("#saveSlackTemplateButton"),
  resetSlackTemplateButton: document.querySelector("#resetSlackTemplateButton"),
  slackTemplateStatus: document.querySelector("#slackTemplateStatus"),
  slackMessage: document.querySelector("#slackMessage"),
  slackComposer: document.querySelector("#slackComposer"),
  slackMessageModal: document.querySelector("#slackMessageModal"),
  slackComposerLarge: document.querySelector("#slackComposerLarge"),
  expandSlackMessageButton: document.querySelector("#expandSlackMessageButton"),
  closeSlackMessageModal: document.querySelector("#closeSlackMessageModal"),
  resetSlackDraftButton: document.querySelector("#resetSlackDraftButton"),
  formatButtons: document.querySelectorAll("[data-format]"),
  slackConfirm: document.querySelector("#slackConfirm"),
  sendSlackButton: document.querySelector("#sendSlackButton"),
  slackSendStatus: document.querySelector("#slackSendStatus"),
  toolNavItems: document.querySelectorAll(".tool-nav-item[data-tool-panel]"),
  toolPanels: document.querySelectorAll("[data-tool-content]"),
  birthdateInput: document.querySelector("#birthdateInput"),
  birthdateNormalizeButton: document.querySelector("#birthdateNormalizeButton"),
  birthdateSampleButton: document.querySelector("#birthdateSampleButton"),
  birthdateCopyDateButton: document.querySelector("#birthdateCopyDateButton"),
  birthdateCopyAgeButton: document.querySelector("#birthdateCopyAgeButton"),
  birthdateClearButton: document.querySelector("#birthdateClearButton"),
  birthdateStatus: document.querySelector("#birthdateStatus"),
  birthdateResultRows: document.querySelector("#birthdateResultRows"),
  schoolInput: document.querySelector("#schoolInput"),
  schoolClassifyButton: document.querySelector("#schoolClassifyButton"),
  schoolSampleButton: document.querySelector("#schoolSampleButton"),
  schoolCopyNameButton: document.querySelector("#schoolCopyNameButton"),
  schoolCopyGraduationButton: document.querySelector("#schoolCopyGraduationButton"),
  schoolClearButton: document.querySelector("#schoolClearButton"),
  schoolStatus: document.querySelector("#schoolStatus"),
  schoolResultRows: document.querySelector("#schoolResultRows"),
};

const KNOWN_JUNIOR_COLLEGES = new Set([
  "가톨릭상지대학교",
  "강동대학교",
  "강릉영동대학교",
  "강원도립대학교",
  "거제대학교",
  "경기과학기술대학교",
  "경남도립거창대학",
  "경남도립남해대학",
  "경민대학교",
  "경복대학교",
  "경북보건대학교",
  "경북전문대학교",
  "계명문화대학교",
  "광주보건대학교",
  "구미대학교",
  "국제대학교",
  "군산간호대학교",
  "김포대학교",
  "김해대학교",
  "농협대학교",
  "대경대학교",
  "대구공업대학교",
  "대구과학대학교",
  "대구보건대학교",
  "대덕대학교",
  "대동대학교",
  "대림대학교",
  "대원대학교",
  "대전과학기술대학교",
  "동강대학교",
  "동남보건대학교",
  "동서울대학교",
  "동아보건대학교",
  "동양미래대학교",
  "동원과학기술대학교",
  "두원공과대학교",
  "마산대학교",
  "명지전문대학",
  "목포과학대학교",
  "문경대학교",
  "배화여자대학교",
  "부천대학교",
  "삼육보건대학교",
  "서영대학교",
  "서일대학교",
  "서정대학교",
  "서울여자간호대학교",
  "서울예술대학교",
  "선린대학교",
  "송곡대학교",
  "송호대학교",
  "수성대학교",
  "수원과학대학교",
  "수원여자대학교",
  "순천제일대학교",
  "숭의여자대학교",
  "신구대학교",
  "신성대학교",
  "아주자동차대학교",
  "안동과학대학교",
  "안산대학교",
  "여주대학교",
  "연성대학교",
  "연암공과대학교",
  "연암대학교",
  "영남이공대학교",
  "영진전문대학교",
  "오산대학교",
  "용인예술과학대학교",
  "원광보건대학교",
  "유한대학교",
  "인덕대학교",
  "장안대학교",
  "전남과학대학교",
  "전남도립대학교",
  "전북과학대학교",
  "전주비전대학교",
  "제주관광대학교",
  "제주한라대학교",
  "조선간호대학교",
  "창원문성대학교",
  "청강문화산업대학교",
  "충남도립대학교",
  "충북도립대학교",
  "충북보건과학대학교",
  "충청대학교",
  "포항대학교",
  "한국골프대학교",
  "한국관광대학교",
  "한국복지대학교",
  "한국승강기대학교",
  "한국영상대학교",
  "한림성심대학교",
  "한양여자대학교",
  "한영대학교",
  "혜전대학교",
  "호산대학교",
]);

const FOUR_YEAR_SPECIAL_NAMES = new Set([
  "KAIST",
  "UNIST",
  "GIST",
  "DGIST",
  "한국과학기술원",
  "울산과학기술원",
  "광주과학기술원",
  "대구경북과학기술원",
  "포항공과대학교",
  "한국예술종합학교",
]);

const KNOWN_FOUR_YEAR_UNIVERSITIES = new Set([
  "가천대학교",
  "가톨릭관동대학교",
  "고려대학교",
  "경북대학교",
  "국민대학교",
  "동아대학교",
  "부경대학교",
  "부산대학교",
  "상명대학교",
  "성균관대학교",
  "순천향대학교",
  "숙명여자대학교",
  "숭실대학교",
  "안양대학교",
  "이화여자대학교",
  "조선대학교",
  "중앙대학교",
  "천안대학교",
  "한국교통대학교",
  "한국방송통신대학교",
  "한국외국어대학교",
  "한국항공대학교",
  "한양대학교",
  "호서대학교",
  "홍익대학교",
]);

const FOUR_YEAR_ALIASES = new Set([
  "가천대",
  "가톨릭관동대",
  "강원대",
  "건국대",
  "경기대",
  "경북대",
  "경상국립대",
  "경인교대",
  "경희대",
  "계명대",
  "고려대",
  "공주교대",
  "공주대",
  "광운대",
  "광주교대",
  "국민대",
  "단국대",
  "덕성여대",
  "동국대",
  "동덕여대",
  "동양대",
  "명지대",
  "목포대",
  "부경대",
  "부산교대",
  "부산대",
  "상명대",
  "서강대",
  "서울과기대",
  "서울교대",
  "서울대",
  "서울시립대",
  "성균관대",
  "성신여대",
  "세종대",
  "숙명여대",
  "순천대",
  "순천향대",
  "숭실대",
  "아주대",
  "연세대",
  "영남대",
  "이화여대",
  "인하대",
  "전남대",
  "전북대",
  "전주교대",
  "제주대",
  "중앙대",
  "진주교대",
  "창원대",
  "청주교대",
  "충남대",
  "충북대",
  "춘천교대",
  "포스텍",
  "포항공대",
  "한국교원대",
  "한국외대",
  "한국체대",
  "한국해양대",
  "한국항공대",
  "한국교통대",
  "한양대",
  "한예종",
  "호서대",
  "협성대",
  "홍익대",
  "KAIST",
  "UNIST",
  "GIST",
  "DGIST",
]);

const KNOWN_JUNIOR_ALIASES = new Set([
  "동양미래대",
  "명지전문대",
  "명전",
  "서울예대",
  "서일대",
  "인덕대",
  "대림대",
  "부천대",
  "연성대",
  "신구대",
  "영진전문대",
  "영남이공대",
  "한양여대",
]);

const AMBIGUOUS_SCHOOL_NAMES = new Set([
  "경북",
  "계명",
  "광주",
  "대구",
  "대전",
  "동양",
  "명지",
  "부산",
  "서울",
  "수원",
  "영남",
  "인하",
  "전주",
  "제주",
  "한양",
]);

const KNOWN_JUNIOR_COLLEGE_KEYS = new Set([...KNOWN_JUNIOR_COLLEGES].map(canonicalSchoolKey));
const FOUR_YEAR_SPECIAL_KEYS = new Set([...FOUR_YEAR_SPECIAL_NAMES].map(canonicalSchoolKey));
const KNOWN_FOUR_YEAR_UNIVERSITY_KEYS = new Set([...KNOWN_FOUR_YEAR_UNIVERSITIES].flatMap(createSchoolAliasKeys));
const JUNIOR_ALIAS_KEYS = new Set([
  ...[...KNOWN_JUNIOR_COLLEGES].flatMap(createSchoolAliasKeys),
  ...[...KNOWN_JUNIOR_ALIASES].map(canonicalSchoolKey),
]);
const FOUR_YEAR_ALIAS_KEYS = new Set([
  ...[...FOUR_YEAR_SPECIAL_NAMES].flatMap(createSchoolAliasKeys),
  ...[...FOUR_YEAR_ALIASES].flatMap(createUniversityAliasKeys),
]);
const AMBIGUOUS_SCHOOL_KEYS = new Set([...AMBIGUOUS_SCHOOL_NAMES].map(canonicalSchoolKey));
const SCHOOL_EXTRACTION_ALIASES = createKnownSchoolExtractionAliases();

init();

async function init() {
  wireEvents();
  await switchTab(getInitialTab(), { updateHash: false });
  await loadStats();
  await loadTodayCandidates();
  await loadNews();
  await loadSlackConfig();
  await loadSlackTemplate();
}

function wireEvents() {
  elements.navItems.forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });

  window.addEventListener("hashchange", () => {
    switchTab(getInitialTab(), { updateHash: false });
  });

  elements.searchInput.addEventListener("input", debounce((event) => {
    state.query = event.target.value;
    loadNews();
  }, 180));

  elements.categorySelect.addEventListener("change", (event) => {
    state.category = event.target.value;
    loadNews();
  });

  elements.regionSelect.addEventListener("change", (event) => {
    state.region = event.target.value;
    loadNews();
  });

  elements.prioritySelect.addEventListener("change", (event) => {
    state.priority = event.target.value;
    loadNews();
  });

  elements.sortSelect.addEventListener("change", (event) => {
    state.sort = event.target.value;
    loadNews();
  });

  elements.refreshButton.addEventListener("click", async () => {
    await loadStats();
    await loadTodayCandidates();
    await loadNews();
  });

  elements.openTodaySlackButton.addEventListener("click", openTodayCandidatesInSlack);
  elements.focusTodayListButton.addEventListener("click", showTodayCandidatesInNewsList);

  elements.reloadSlackButton.addEventListener("click", loadSlackCandidates);
  elements.selectAllSlackCandidatesButton.addEventListener("click", selectAllSlackCandidates);
  elements.clearSlackCandidatesButton.addEventListener("click", clearSlackCandidateSelection);

  elements.slackMinPriority.addEventListener("change", () => {
    state.slack.minPriority = elements.slackMinPriority.value;
    loadSlackCandidates();
  });

  elements.slackRegion.addEventListener("change", () => {
    state.slack.region = elements.slackRegion.value;
    loadSlackCandidates();
  });

  elements.slackSort.addEventListener("change", () => {
    state.slack.sort = elements.slackSort.value;
    loadSlackCandidates();
  });

  elements.slackLimit.addEventListener("change", () => {
    state.slack.limit = elements.slackLimit.value;
    loadSlackCandidates();
  });

  elements.slackIncludeSent.addEventListener("change", () => {
    state.slack.includeSent = elements.slackIncludeSent.checked;
    loadSlackCandidates();
  });

  elements.slackToken.addEventListener("input", () => {
    if (!elements.slackToken.value.trim()) return;
    state.slack.tokenDirty = true;
    state.slack.configured = false;
    elements.slackConfirm.checked = false;
    renderSlackConfigStatus("새 Bot Token은 채널 확인 후 저장해야 적용됩니다.");
    updateSlackSendAvailability();
  });
  elements.loadSlackChannels.addEventListener("click", loadSlackWorkspaceChannels);
  elements.slackChannelSelect.addEventListener("change", () => {
    const selected = getSelectedSlackChannel();
    state.slack.channelId = elements.slackChannelSelect.value;
    state.slack.channelName = selected?.name || "";
    state.slack.configured = Boolean(
      !state.slack.tokenDirty &&
      state.slack.savedChannelId &&
      state.slack.savedChannelId === state.slack.channelId,
    );
    elements.slackChannel.value = state.slack.channelId;
    elements.slackConfirm.checked = false;
    renderSlackConfigStatus();
    updateSlackSendAvailability();
  });
  elements.saveSlackConfig.addEventListener("click", saveSlackConfig);
  elements.saveSlackTemplateButton.addEventListener("click", saveSlackTemplate);
  elements.resetSlackTemplateButton.addEventListener("click", resetSlackTemplateToDefault);

  elements.resetSlackDraftButton.addEventListener("click", () => updateSlackDraft());
  elements.expandSlackMessageButton.addEventListener("click", openSlackMessageModal);
  elements.closeSlackMessageModal.addEventListener("click", closeSlackMessageModal);
  elements.formatButtons.forEach((button) => {
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", () => applySlackFormat(button.dataset.format));
  });
  elements.slackComposer.addEventListener("input", () => syncSlackMessageFromComposer(elements.slackComposer));
  elements.slackComposer.addEventListener("keydown", handleSlackEditorKeydown);
  elements.slackComposer.addEventListener("keyup", updateSlackFormatState);
  elements.slackComposer.addEventListener("mouseup", updateSlackFormatState);
  elements.slackComposer.addEventListener("focus", updateSlackFormatState);
  elements.slackComposer.addEventListener("paste", handleSlackPaste);
  elements.slackComposerLarge.addEventListener("input", () => syncSlackMessageFromComposer(elements.slackComposerLarge));
  elements.slackComposerLarge.addEventListener("keydown", handleSlackEditorKeydown);
  elements.slackComposerLarge.addEventListener("keyup", updateSlackFormatState);
  elements.slackComposerLarge.addEventListener("mouseup", updateSlackFormatState);
  elements.slackComposerLarge.addEventListener("focus", updateSlackFormatState);
  elements.slackComposerLarge.addEventListener("paste", handleSlackPaste);
  document.addEventListener("selectionchange", updateSlackFormatState);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !elements.slackMessageModal.hidden) {
      closeSlackMessageModal();
    }
  });
  elements.slackConfirm.addEventListener("change", updateSlackSendAvailability);
  elements.sendSlackButton.addEventListener("click", sendSlackMessage);

  elements.toolNavItems.forEach((button) => {
    button.addEventListener("click", () => switchToolPanel(button.dataset.toolPanel));
  });
  elements.birthdateNormalizeButton.addEventListener("click", normalizeBirthdates);
  elements.birthdateSampleButton.addEventListener("click", insertBirthdateSample);
  elements.birthdateCopyDateButton.addEventListener("click", () => copyBirthdateColumn("date"));
  elements.birthdateCopyAgeButton.addEventListener("click", () => copyBirthdateColumn("age"));
  elements.birthdateClearButton.addEventListener("click", clearBirthdateTool);
  elements.birthdateInput.addEventListener("input", debounce(normalizeBirthdates, 220));
  elements.schoolClassifyButton.addEventListener("click", classifySchools);
  elements.schoolSampleButton.addEventListener("click", insertSchoolSample);
  elements.schoolCopyNameButton.addEventListener("click", () => copySchoolColumn("name"));
  elements.schoolCopyGraduationButton.addEventListener("click", () => copySchoolColumn("graduation"));
  elements.schoolClearButton.addEventListener("click", clearSchoolTool);
  elements.schoolInput.addEventListener("input", debounce(classifySchools, 220));
}

function getInitialTab() {
  const tabName = window.location.hash.replace("#", "");
  return TAB_NAMES.has(tabName) ? tabName : "news";
}

async function switchTab(tabName, options = {}) {
  const safeTabName = TAB_NAMES.has(tabName) ? tabName : "news";
  const shouldUpdateHash = options.updateHash !== false;
  if (shouldUpdateHash && window.location.hash !== `#${safeTabName}`) {
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${safeTabName}`);
  }

  state.activeTab = safeTabName;
  elements.navItems.forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === safeTabName);
  });
  elements.tabViews.forEach((view) => {
    view.classList.toggle("active", view.id === `${safeTabName}Tab`);
  });
  elements.pageTitle.textContent = TAB_TITLES[safeTabName] || TAB_TITLES.news;

  if (safeTabName === "slack" && !state.slack.loaded) {
    state.slack.loaded = true;
    await loadSlackCandidates();
  }
}

function switchToolPanel(panelName) {
  elements.toolNavItems.forEach((button) => {
    button.classList.toggle("active", button.dataset.toolPanel === panelName);
  });
  elements.toolPanels.forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.toolContent === panelName);
  });
}

function insertBirthdateSample() {
  elements.birthdateInput.value = [
    "2000.01.01",
    "1999-12-31",
    "20000101",
    "2000/1/5",
    "990704",
    "000102",
    "000303-3******",
    "990704-1******",
    "2000년 01월 01일",
  ].join("\n");
  normalizeBirthdates();
}

function clearBirthdateTool() {
  elements.birthdateInput.value = "";
  elements.birthdateStatus.textContent = "입력한 생년월일이 결과 표에 표시됩니다.";
  elements.birthdateResultRows.innerHTML = `<tr><td colspan="2" class="table-empty">아직 정리된 결과가 없습니다.</td></tr>`;
}

function normalizeBirthdates() {
  const lines = elements.birthdateInput.value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    clearBirthdateTool();
    return;
  }

  const today = getTodayParts();
  const results = lines.map((line) => {
    const parsed = parseBirthdate(line, today.year);
    if (!parsed.ok) {
      return {
        normalized: "-",
        age: "-",
        ok: false,
      };
    }

    return {
      normalized: formatBirthdate(parsed.year, parsed.month, parsed.day),
      age: calculateFullAge(parsed, today),
      ok: true,
    };
  });

  renderBirthdateResults(results);
}

function renderBirthdateResults(results) {
  const successCount = results.filter((result) => result.ok).length;
  const failCount = results.length - successCount;
  elements.birthdateStatus.textContent =
    `총 ${results.length.toLocaleString("ko-KR")}개 / 성공 ${successCount.toLocaleString("ko-KR")}개 / 확인 필요 ${failCount.toLocaleString("ko-KR")}개`;

  elements.birthdateResultRows.innerHTML = results.map((result) => `
    <tr class="${result.ok ? "" : "invalid"}">
      <td>${escapeHtml(result.normalized)}</td>
      <td>${escapeHtml(String(result.age))}</td>
    </tr>
  `).join("");
}

function parseBirthdate(value, currentYear) {
  const text = String(value || "").trim();
  if (!text) return { ok: false, message: "빈 값" };

  const firstCell = text.split(/\t|,/)[0].trim();
  let year = 0;
  let month = 0;
  let day = 0;

  const residentNumber = parseResidentNumberBirthdate(firstCell);
  const separated = firstCell.match(/^(\d{4})\D+(\d{1,2})\D+(\d{1,2})$/);
  const compactEight = firstCell.match(/^(\d{4})(\d{2})(\d{2})$/);
  const compactSix = firstCell.match(/^(\d{2})(\d{2})(\d{2})$/);
  const koreanDate = firstCell.match(/^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일?$/);

  if (residentNumber) {
    ({ year, month, day } = residentNumber);
  } else if (separated) {
    [, year, month, day] = separated.map(Number);
  } else if (compactEight) {
    year = Number(compactEight[1]);
    month = Number(compactEight[2]);
    day = Number(compactEight[3]);
  } else if (compactSix) {
    const shortYear = Number(compactSix[1]);
    const currentShortYear = currentYear % 100;
    year = shortYear > currentShortYear ? 1900 + shortYear : 2000 + shortYear;
    month = Number(compactSix[2]);
    day = Number(compactSix[3]);
  } else if (koreanDate) {
    year = Number(koreanDate[1]);
    month = Number(koreanDate[2]);
    day = Number(koreanDate[3]);
  } else {
    return { ok: false, message: "형식 확인" };
  }

  if (!isValidBirthdate(year, month, day, currentYear)) {
    return { ok: false, message: "날짜 확인" };
  }

  return { ok: true, year, month, day };
}

function parseResidentNumberBirthdate(value) {
  const compact = String(value || "").replace(/\s+/g, "");
  if (!compact.includes("-") && compact.length < 13) return null;

  const match = compact.match(/^(\d{2})(\d{2})(\d{2})-?([0-9])(?:[0-9*]{0,7})$/);
  if (!match) return null;

  const centuryByCode = {
    1: 1900,
    2: 1900,
    5: 1900,
    6: 1900,
    3: 2000,
    4: 2000,
    7: 2000,
    8: 2000,
    9: 1800,
    0: 1800,
  };
  const century = centuryByCode[match[4]];
  if (!century) return null;

  return {
    year: century + Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

function isValidBirthdate(year, month, day, currentYear) {
  if (year < 1900 || year > currentYear) return false;
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function calculateFullAge(birthdate, today) {
  let age = today.year - birthdate.year;
  const birthdayPassed =
    today.month > birthdate.month ||
    (today.month === birthdate.month && today.day >= birthdate.day);
  if (!birthdayPassed) age -= 1;
  return age;
}

function getTodayParts() {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

function formatBirthdate(year, month, day) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

async function copyBirthdateColumn(column) {
  const columnIndex = column === "age" ? 1 : 0;
  const label = column === "age" ? "만 나이" : "정리된 생년월일";
  const rows = [...elements.birthdateResultRows.querySelectorAll("tr")]
    .filter((row) => row.children.length >= 2)
    .filter((row) => !row.classList.contains("invalid"))
    .map((row) => row.children[columnIndex].textContent.trim())
    .filter((value) => value && value !== "-");

  if (rows.length === 0) {
    elements.birthdateStatus.textContent = `복사할 ${label} 결과가 없습니다.`;
    return;
  }

  const text = rows.join("\n");

  try {
    await navigator.clipboard.writeText(text);
    elements.birthdateStatus.textContent = `${label} ${rows.length.toLocaleString("ko-KR")}개를 복사했습니다.`;
  } catch {
    fallbackCopyText(text);
    elements.birthdateStatus.textContent = `${label} ${rows.length.toLocaleString("ko-KR")}개를 복사했습니다.`;
  }
}

function insertSchoolSample() {
  elements.schoolInput.value = [
    "서울대",
    "한양대",
    "한예종",
    "동양미래대학교",
    "명지전문대학",
    "서울예대",
    "한양",
    "서울고등학교",
    "잠실고",
    "OO직업전문학교",
  ].join("\n");
  classifySchools();
}

function clearSchoolTool() {
  elements.schoolInput.value = "";
  elements.schoolStatus.textContent = "괄호·캠퍼스·졸업 문구를 정리하고, 대학원·2년제·해외대학 표시는 최종 학력으로 반영합니다.";
  elements.schoolResultRows.innerHTML = `<tr><td colspan="3" class="table-empty">아직 판별된 결과가 없습니다.</td></tr>`;
}

function classifySchools() {
  const lines = elements.schoolInput.value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    clearSchoolTool();
    return;
  }

  const results = lines.map(classifySchoolName);
  renderSchoolResults(results);
}

function renderSchoolResults(results) {
  const graduateCount = results.filter((result) => result.kind === "graduate").length;
  const universityCount = results.filter((result) => result.kind === "university").length;
  const juniorCount = results.filter((result) => result.kind === "junior").length;
  const highSchoolCount = results.filter((result) => result.kind === "high-school").length;
  const checkCount = results.filter((result) => result.kind === "needs-check").length;

  elements.schoolStatus.textContent =
    `총 ${results.length.toLocaleString("ko-KR")}개 / 대학원 ${graduateCount.toLocaleString("ko-KR")}개 / 대학교 ${universityCount.toLocaleString("ko-KR")}개 / 전문대 ${juniorCount.toLocaleString("ko-KR")}개 / 고등학교 ${highSchoolCount.toLocaleString("ko-KR")}개 / 확인 필요 ${checkCount.toLocaleString("ko-KR")}개`;

  elements.schoolResultRows.innerHTML = results.map((result) => `
    <tr class="${escapeAttribute(result.kind)}">
      <td>${escapeHtml(result.name)}</td>
      <td>${escapeHtml(result.graduation)}</td>
      <td>${escapeHtml(result.reason)}</td>
    </tr>
  `).join("");
}

function classifySchoolName(value) {
  const name = normalizeSchoolName(value);
  if (!name) {
    return {
      name: "-",
      graduation: "확인 필요",
      kind: "needs-check",
      reason: "학교명 없음",
    };
  }

  const key = canonicalSchoolKey(name);
  const compact = key.toLowerCase();
  const educationSignal = getEducationSignal(value, name);

  if (educationSignal) {
    return {
      name,
      graduation: educationSignal.graduation,
      kind: educationSignal.kind,
      reason: educationSignal.reason,
    };
  }

  const highSchoolReason = getHighSchoolReason(compact);
  if (highSchoolReason) {
    return {
      name,
      graduation: "고등학교 졸업",
      kind: "high-school",
      reason: highSchoolReason,
    };
  }

  if (isNonCollegeInstitution(compact)) {
    return {
      name,
      graduation: "확인 필요",
      kind: "needs-check",
      reason: "직업학교/평생교육원 계열은 별도 확인",
    };
  }

  if (AMBIGUOUS_SCHOOL_KEYS.has(key)) {
    return {
      name,
      graduation: "확인 필요",
      kind: "needs-check",
      reason: "2년제/4년제 계열이 모두 있을 수 있는 축약명",
    };
  }

  const juniorMatched = KNOWN_JUNIOR_COLLEGE_KEYS.has(key) || JUNIOR_ALIAS_KEYS.has(key);
  const universityMatched =
    FOUR_YEAR_SPECIAL_KEYS.has(key) ||
    KNOWN_FOUR_YEAR_UNIVERSITY_KEYS.has(key) ||
    FOUR_YEAR_ALIAS_KEYS.has(key);

  if (juniorMatched && universityMatched) {
    return {
      name,
      graduation: "확인 필요",
      kind: "needs-check",
      reason: "2년제/4년제 후보가 모두 일치",
    };
  }

  if (juniorMatched) {
    return {
      name,
      graduation: "전문대 졸업",
      kind: "junior",
      reason: "전문대 사전 일치",
    };
  }

  if (universityMatched) {
    return {
      name,
      graduation: "대학교 졸업",
      kind: "university",
      reason: FOUR_YEAR_SPECIAL_KEYS.has(key) ? "4년제 특수대학 사전 일치" : "4년제 대학 사전 일치",
    };
  }

  if (compact.includes("대학")) {
    return {
      name,
      graduation: "확인 필요",
      kind: "needs-check",
      reason: "등록된 학교명/약칭 아님",
    };
  }

  return {
    name,
    graduation: "확인 필요",
    kind: "needs-check",
    reason: "학교명 형식 확인",
  };
}

function normalizeSchoolName(value) {
  const firstCell = String(value || "").split(/\t|,/)[0];
  const text = firstCell.normalize("NFKC").trim();
  const rawCompact = canonicalSchoolKey(text).toLowerCase();
  const hasNonCollegeSignal = isNonCollegeInstitution(rawCompact);
  const hasGraduateSignal = hasGraduateSchoolSignal(text, rawCompact);

  const bracketSchoolName = extractSchoolNameFromBrackets(text);
  if (bracketSchoolName) return bracketSchoolName;

  if (hasNonCollegeSignal && !hasGraduateSignal) {
    return cleanSchoolNameText(text);
  }

  const knownSchoolName = extractKnownSchoolNameFromText(text);
  if (knownSchoolName) return knownSchoolName;

  const patternedSchoolName = extractPatternedSchoolNameFromText(text);
  if (patternedSchoolName) return patternedSchoolName;

  if (hasNonCollegeSignal) {
    return cleanSchoolNameText(text);
  }

  if (getGraduationExpression(canonicalSchoolKey(text))) return text;

  return cleanSchoolNameText(text);
}

function canonicalSchoolKey(value) {
  return String(value || "")
    .normalize("NFKC")
    .replace(/\([^)]*\)/g, "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/(서울|세종|안성|수원|천안|아산|국제|글로벌|미래|ERICA|에리카)캠퍼스/gi, "")
    .replace(/(ERICA|에리카)/gi, "")
    .replace(/캠퍼스|본교|분교|제[0-9]+캠/g, "")
    .replace(/[\s·ㆍ.,/_|-]/g, "")
    .trim();
}

function extractSchoolNameFromBrackets(value) {
  const matches = String(value || "").matchAll(/[\(\[]([^)\]]+)[\)\]]/g);
  for (const match of matches) {
    const candidate = cleanSchoolNameText(match[1]);
    if (hasSchoolNameCue(candidate)) return candidate;
  }
  return "";
}

function extractKnownSchoolNameFromText(value) {
  const textKey = canonicalSchoolKey(cleanSchoolNameText(value)).toLowerCase();
  if (!textKey) return "";

  const matched = SCHOOL_EXTRACTION_ALIASES.find((entry) => {
    if (!textKey.includes(entry.key)) return false;
    return !isUnsafeSchoolAliasMatch(textKey, entry.key);
  });
  return matched ? matched.label : "";
}

function isUnsafeSchoolAliasMatch(textKey, schoolKey) {
  return schoolKey.endsWith("대") && textKey.includes(`${schoolKey}학원`);
}

function extractPatternedSchoolNameFromText(value) {
  const text = cleanSchoolNameText(value);
  const patterns = [
    /([가-힣a-z0-9]{2,}(?:전문대학교|전문대학|대학교|고등학교))/gi,
    /([가-힣a-z0-9]{2,}대학)(?!원)/gi,
    /(?:^|[\s:：;,\-/=])([가-힣a-z0-9]{2,}고)(?=$|[\s:：;,\-/=])/gi,
  ];

  for (const pattern of patterns) {
    const matches = text.matchAll(pattern);
    for (const match of matches) {
      const candidate = cleanSchoolNameText(match[1]);
      if (hasSchoolNameCue(candidate)) return candidate;
    }
  }

  return "";
}

function cleanSchoolNameText(value) {
  return String(value || "")
    .normalize("NFKC")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/^\s*(?:최종\s*)?(?:학력|학교명|학교|출신\s*학교|졸업\s*학교|고교|대학)\s*[:：=\-/]?\s*/i, " ")
    .replace(/졸업\s*예정|졸업예정|졸예|재학\s*중?|휴학\s*중?|수료|중퇴/gi, " ")
    .replace(/^(?:대학교|대학|학사)\s*(?:졸업|졸)?\s*/i, " ")
    .replace(/(?:학사\s*졸업|졸업|졸)/gi, " ")
    .replace(/\s*(?:서울|세종|안성|수원|천안|아산|국제|글로벌|미래|ERICA|에리카)\s*캠퍼스$/i, "")
    .replace(/\s+[가-힣a-z0-9]+\s*(?:캠퍼스|캠)$/i, "")
    .replace(/\s*(?:ERICA|에리카)$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function hasSchoolNameCue(value) {
  const key = canonicalSchoolKey(value).toLowerCase();
  return Boolean(
    key &&
    (
      key.includes("대학교") ||
      key.includes("대학") ||
      key.includes("전문대") ||
      key.includes("고등학교") ||
      key.endsWith("대") ||
      isHighSchoolAbbreviation(key) ||
      ["kaist", "unist", "gist", "dgist", "한예종", "포스텍"].includes(key)
    )
  );
}

function getEducationSignal(rawValue, normalizedName) {
  const rawText = String(rawValue || "").normalize("NFKC");
  const rawKey = canonicalSchoolKey(rawText).toLowerCase();
  const nameKey = canonicalSchoolKey(normalizedName).toLowerCase();
  const rawExpression = getGraduationExpression(rawKey) || getGraduationExpression(nameKey);

  if (rawExpression) {
    return { ...rawExpression, reason: "학력 표현" };
  }

  if (hasGraduateSchoolSignal(rawText, rawKey)) {
    return { graduation: "대학원 졸업", kind: "graduate", reason: "대학원 학력 표시" };
  }

  if (hasJuniorCollegeSignal(rawText, rawKey)) {
    return { graduation: "전문대 졸업", kind: "junior", reason: "2년제/전문대 학력 표시" };
  }

  if (hasForeignUniversitySignal(rawText, rawKey)) {
    return { graduation: "대학교 졸업", kind: "university", reason: "해외 대학 표시" };
  }

  return null;
}

function hasGraduateSchoolSignal(rawText, compactKey) {
  return (
    compactKey.includes("대학원") ||
    compactKey.includes("석사") ||
    compactKey.includes("박사") ||
    /graduate\s*school|master'?s?|doctor(?:ate)?|ph\.?d\.?|mba/i.test(rawText)
  );
}

function hasJuniorCollegeSignal(rawText, compactKey) {
  return (
    /2\s*년\s*제|2\s*year|two\s*year/i.test(rawText) ||
    compactKey.includes("2년제") ||
    compactKey.includes("전문대") ||
    compactKey.includes("전문학사") ||
    compactKey.includes("초대졸")
  );
}

function hasForeignUniversitySignal(rawText, compactKey) {
  return (
    /(?:^|[^a-z])(university|college|universit(?:y|e|é|ät)|institute\s+of\s+technology)(?:[^a-z]|$)/i.test(rawText) ||
    compactKey.includes("overseasuniversity") ||
    compactKey.includes("foreignuniversity") ||
    compactKey.includes("해외대학") ||
    compactKey.includes("해외대학교") ||
    compactKey.includes("국외대학") ||
    compactKey.includes("국외대학교") ||
    compactKey.includes("외국대학") ||
    compactKey.includes("외국대학교")
  );
}

function getGraduationExpression(compactKey) {
  if ([
    "대학원졸",
    "대학원졸업",
    "석사",
    "석사졸",
    "석사졸업",
    "박사",
    "박사졸",
    "박사졸업",
  ].includes(compactKey)) {
    return { graduation: "대학원 졸업", kind: "graduate" };
  }

  if ([
    "대졸",
    "4년제졸",
    "4년제졸업",
    "사년제졸",
    "사년제졸업",
    "대학졸",
    "대학졸업",
    "대학교졸",
    "대학교졸업",
    "학사",
    "학사졸",
    "학사졸업",
  ].includes(compactKey)) {
    return { graduation: "대학교 졸업", kind: "university" };
  }

  if ([
    "초대졸",
    "전문대졸",
    "전문대졸업",
    "전문대학졸",
    "전문대학졸업",
    "전문학사",
    "전문학사졸",
    "전문학사졸업",
  ].includes(compactKey)) {
    return { graduation: "전문대 졸업", kind: "junior" };
  }

  if ([
    "고졸",
    "고등학교졸",
    "고등학교졸업",
  ].includes(compactKey)) {
    return { graduation: "고등학교 졸업", kind: "high-school" };
  }

  return null;
}

function createKnownSchoolExtractionAliases() {
  const seen = new Set();
  const entries = [];

  const push = (label, keys) => {
    keys.forEach((key) => {
      const compactKey = String(key || "").toLowerCase();
      if (!compactKey || compactKey.length < 3 || seen.has(compactKey)) return;
      seen.add(compactKey);
      entries.push({ key: compactKey, label });
    });
  };

  [...KNOWN_FOUR_YEAR_UNIVERSITIES].forEach((name) => push(name, createSchoolAliasKeys(name)));
  [...FOUR_YEAR_SPECIAL_NAMES].forEach((name) => push(name, createSchoolAliasKeys(name)));
  [...FOUR_YEAR_ALIASES].forEach((name) => push(name, createUniversityAliasKeys(name)));
  [...KNOWN_JUNIOR_COLLEGES].forEach((name) => push(name, createSchoolAliasKeys(name)));
  [...KNOWN_JUNIOR_ALIASES].forEach((name) => push(name, createSchoolAliasKeys(name)));

  return entries.sort((a, b) => b.key.length - a.key.length);
}

function createSchoolAliasKeys(value) {
  const text = String(value || "").normalize("NFKC").trim();
  const aliases = new Set([canonicalSchoolKey(text)]);

  [
    text.replace(/전문대학$/, "전문대"),
    text.replace(/대학교$/, "대"),
    text.replace(/대학$/, "대"),
  ].forEach((alias) => {
    const key = canonicalSchoolKey(alias);
    if (key) aliases.add(key);
  });

  return [...aliases];
}

function createUniversityAliasKeys(value) {
  const text = String(value || "").normalize("NFKC").trim();
  const aliases = new Set(createSchoolAliasKeys(text));

  if (text.endsWith("대")) {
    aliases.add(canonicalSchoolKey(`${text.slice(0, -1)}대학교`));
  }

  return [...aliases].filter(Boolean);
}

function getHighSchoolReason(compactKey) {
  if (compactKey.endsWith("고등학교")) return "고등학교 명칭";
  if (isHighSchoolAbbreviation(compactKey)) return "고등학교 약칭";
  return "";
}

function isHighSchoolAbbreviation(compactKey) {
  return /^[가-힣a-z0-9]{2,}고$/i.test(compactKey);
}

function isNonCollegeInstitution(compactKey) {
  return [
    "직업전문학교",
    "대학원대학교",
    "대학원",
    "평생교육원",
    "전산원",
    "학점은행",
    "아카데미",
    "교육원",
  ].some((keyword) => compactKey.includes(keyword));
}

async function copySchoolColumn(column) {
  const columnIndex = column === "graduation" ? 1 : 0;
  const label = column === "graduation" ? "졸업구분" : "정리된 학교명";
  const rows = [...elements.schoolResultRows.querySelectorAll("tr")]
    .filter((row) => row.children.length >= 3)
    .map((row) => row.children[columnIndex].textContent.trim())
    .filter((value) => value && value !== "-");

  if (rows.length === 0) {
    elements.schoolStatus.textContent = `복사할 ${label} 결과가 없습니다.`;
    return;
  }

  const text = rows.join("\n");

  try {
    await navigator.clipboard.writeText(text);
    elements.schoolStatus.textContent = `${label} ${rows.length.toLocaleString("ko-KR")}개를 복사했습니다.`;
  } catch {
    fallbackCopyText(text);
    elements.schoolStatus.textContent = `${label} ${rows.length.toLocaleString("ko-KR")}개를 복사했습니다.`;
  }
}

function fallbackCopyText(text) {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
}

async function loadStats() {
  try {
    const stats = await fetchJson("/api/stats");
    state.stats = stats;
    state.categories = stats.categories || [];
    renderStats(stats);
  } catch (error) {
    elements.dbStatus.textContent = "DB 연결 실패";
    elements.lastRun.textContent = error.message;
  }
}

async function loadNews() {
  const params = new URLSearchParams({
    q: state.query,
    category: state.category,
    region: state.region,
    priority: state.priority,
    sort: state.sort,
    limit: "250",
  });

  try {
    elements.resultSummary.textContent = "불러오는 중";
    const result = await fetchJson(`/api/news?${params.toString()}`);
    renderNews(result.rows || [], result.total || 0);
  } catch (error) {
    elements.resultSummary.textContent = "불러오기 실패";
    elements.newsList.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
  }
}

async function loadTodayCandidates() {
  try {
    elements.todayCandidateSummary.textContent = "오늘 보낼 후보를 확인하는 중입니다.";
    elements.todayCandidateList.innerHTML = `<div class="today-empty">후보를 정리하고 있습니다.</div>`;
    const result = await fetchJson("/api/today-candidates?limit=6&minPriority=70");
    state.todayCandidates = result;
    renderTodayCandidates(result);
  } catch (error) {
    state.todayCandidates = null;
    elements.todayCandidateCount.textContent = "-";
    elements.todayDirectCount.textContent = "-";
    elements.todayCandidateDate.textContent = "-";
    elements.todayCandidateSummary.textContent = `오늘 후보를 불러오지 못했습니다: ${error.message}`;
    elements.todayCandidateList.innerHTML = `<div class="today-empty">${escapeHtml(error.message)}</div>`;
  }
}

function renderTodayCandidates(data) {
  const rows = data.rows || [];
  const displayDate = data.displayDate || data.today || "-";
  const fallbackText = data.usedFallbackDate
    ? `오늘 새 후보가 없어 ${displayDate} 기준 최신 후보를 보여줍니다.`
    : `${displayDate} 기준 오늘 검토할 후보입니다.`;
  const regionText = (data.regions || [])
    .slice(0, 3)
    .map((item) => `${item.name} ${item.count}`)
    .join(" · ");

  elements.todayCandidateCount.textContent = Number(data.total || 0).toLocaleString("ko-KR");
  elements.todayDirectCount.textContent = Number(data.directCount || 0).toLocaleString("ko-KR");
  elements.todayCandidateDate.textContent = displayDate;
  elements.todayCandidateSummary.textContent = regionText
    ? `${fallbackText} 지역 분포: ${regionText}`
    : fallbackText;

  if (rows.length === 0) {
    elements.todayCandidateList.innerHTML = `
      <div class="today-empty">
        <strong>지금 발송할 고우선순위 미발송 후보가 없습니다.</strong>
        <span>크롤링을 다시 실행하거나 우선순위 기준을 낮추면 후보가 생길 수 있습니다.</span>
      </div>
    `;
    return;
  }

  elements.todayCandidateList.innerHTML = rows.map(renderTodayCandidateCard).join("");
}

function renderTodayCandidateCard(row, index) {
  const priorityTone = row.priority_score >= 94 ? "top" : row.priority_score >= 88 ? "high" : "steady";
  const tags = splitTags(row.auto_tags || row.tags)
    .slice(0, 3)
    .map((tag) => `<span class="mini-tag">${escapeHtml(tag)}</span>`)
    .join("");

  return `
    <article class="today-candidate-card ${priorityTone}">
      <div class="today-rank">${index + 1}</div>
      <div class="today-card-body">
        <div class="today-meta">
          <span class="badge priority ${row.priority_score >= 88 ? "top" : "high"}">${escapeHtml(row.priority_label)} ${row.priority_score}</span>
          <span class="badge">${escapeHtml(row.main_category || "미분류")}</span>
          <span class="badge">${escapeHtml(row.region || "미분류")}</span>
        </div>
        <a class="today-title" href="${escapeAttribute(row.detail_url || "#")}" target="_blank" rel="noreferrer">${escapeHtml(row.title || "(제목 없음)")}</a>
        <p>${escapeHtml(trimSummary(row.summary || "", 115))}</p>
        <div class="today-tags">
          <span class="mini-tag strong">${escapeHtml(row.priority_reason || "우선순위")}</span>
          ${tags}
        </div>
      </div>
    </article>
  `;
}

async function openTodayCandidatesInSlack() {
  elements.slackMinPriority.value = "70";
  elements.slackRegion.value = "all";
  elements.slackSort.value = "priority";
  elements.slackLimit.value = "20";
  elements.slackIncludeSent.checked = false;
  await switchTab("slack");
  await loadSlackCandidates();
}

async function showTodayCandidatesInNewsList() {
  state.priority = "70";
  state.sort = "priority";
  elements.prioritySelect.value = "70";
  elements.sortSelect.value = "priority";
  await loadNews();
  elements.newsList.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function loadSlackConfig() {
  try {
    const config = await fetchJson("/api/slack/config");
    applySlackConfig(config);
    elements.slackToken.placeholder = state.slack.maskedToken || "xoxb-...";
    renderSlackChannelOptions();
    renderSlackWorkspaceInfo();
    renderSlackConfigStatus();
  } catch (error) {
    state.slack.configured = false;
    elements.slackConfigStatus.textContent = `연결 정보 확인 실패: ${error.message}`;
  } finally {
    updateSlackSendAvailability();
  }
}

function applySlackConfig(config) {
  state.slack.configured = Boolean(config.configured);
  state.slack.channelId = config.channelId || "";
  state.slack.savedChannelId = config.channelId || "";
  state.slack.channelName = config.channelName || state.slack.channelName || "";
  state.slack.workspaceName = config.teamName || state.slack.workspaceName || "";
  state.slack.workspaceUrl = config.teamUrl || state.slack.workspaceUrl || "";
  state.slack.botUser = config.botUser || state.slack.botUser || "";
  state.slack.maskedToken = config.maskedToken || state.slack.maskedToken || "";
  state.slack.tokenDirty = false;
  elements.slackChannel.value = state.slack.channelId;
}

async function loadSlackWorkspaceChannels() {
  const botToken = elements.slackToken.value.trim();

  elements.loadSlackChannels.disabled = true;
  elements.saveSlackConfig.disabled = true;
  elements.slackConfigStatus.textContent = "Slack 워크스페이스와 채널을 확인 중";

  try {
    const result = await postJson("/api/slack/inspect", { botToken });
    applySlackInspection(result);
    renderSlackWorkspaceInfo();
    renderSlackChannelOptions();

    const sendableCount = state.slack.channels.filter((channel) => channel.isMember).length;
    const workspaceName = state.slack.workspaceName || "워크스페이스";
    const warningText = state.slack.channelWarnings.length ? ` ${state.slack.channelWarnings.join(" ")}` : "";
    renderSlackConfigStatus(`${workspaceName} 확인 완료. 발송 가능한 채널 ${sendableCount}개 중 하나를 선택하고 저장하세요.${warningText}`);
  } catch (error) {
    elements.slackConfigStatus.textContent = `채널 확인 실패: ${formatApiError(error)}`;
  } finally {
    elements.loadSlackChannels.disabled = false;
    elements.saveSlackConfig.disabled = false;
    updateSlackSendAvailability();
  }
}

function formatApiError(error) {
  const parts = [error.message || "요청 실패"];
  if (error.code) parts.push(`코드: ${error.code}`);
  if (error.neededScope) parts.push(`필요 권한: ${error.neededScope}`);
  if (error.detail) parts.push(`상세: ${error.detail}`);
  return parts.join(" / ");
}

function applySlackInspection(result) {
  state.slack.workspaceName = result.workspace?.name || "";
  state.slack.workspaceUrl = result.workspace?.url || "";
  state.slack.botUser = result.bot?.name || "";
  state.slack.channels = Array.isArray(result.channels) ? result.channels : [];
  state.slack.channelWarnings = Array.isArray(result.warnings) ? result.warnings : [];

  const current = state.slack.channelId;
  const currentStillSendable = state.slack.channels.some((channel) => channel.id === current && channel.isMember);
  const firstSendable = state.slack.channels.find((channel) => channel.isMember);

  if (!currentStillSendable) {
    state.slack.channelId = firstSendable?.id || "";
    state.slack.channelName = firstSendable?.name || "";
  } else {
    const selected = state.slack.channels.find((channel) => channel.id === current);
    state.slack.channelName = selected?.name || state.slack.channelName || "";
  }

  state.slack.configured = Boolean(
    !state.slack.tokenDirty &&
    state.slack.savedChannelId &&
    state.slack.savedChannelId === state.slack.channelId,
  );
  elements.slackChannel.value = state.slack.channelId;
}

function renderSlackChannelOptions() {
  const channels = state.slack.channels || [];
  const current = state.slack.channelId;
  const options = [];

  if (current && !channels.some((channel) => channel.id === current)) {
    const label = state.slack.channelName ? `#${state.slack.channelName}` : current;
    options.push(`<option value="${escapeAttribute(current)}" selected>${escapeHtml(label)} (저장됨)</option>`);
  }

  for (const channel of channels) {
    const disabled = channel.isMember ? "" : "disabled";
    const selected = channel.id === current ? "selected" : "";
    const memberText = channel.isMember ? "" : " · 봇 초대 필요";
    const privateText = channel.isPrivate ? "비공개 · " : "";
    const countText = Number.isFinite(channel.memberCount) ? ` · ${channel.memberCount.toLocaleString("ko-KR")}명` : "";
    const label = `#${channel.name} (${privateText}${channel.id}${countText}${memberText})`;
    options.push(`<option value="${escapeAttribute(channel.id)}" ${selected} ${disabled}>${escapeHtml(label)}</option>`);
  }

  if (options.length === 0) {
    options.push(`<option value="">먼저 채널을 불러오세요</option>`);
  }

  elements.slackChannelSelect.innerHTML = options.join("");
  elements.slackChannelSelect.disabled = options.length === 1 && !current && channels.length === 0;
  elements.slackChannelSelect.value = current || "";
  elements.slackChannel.value = elements.slackChannelSelect.value;
}

function getSelectedSlackChannel() {
  return state.slack.channels.find((channel) => channel.id === elements.slackChannelSelect.value) || null;
}

function renderSlackWorkspaceInfo() {
  const hasInfo = state.slack.workspaceName || state.slack.botUser || state.slack.channels.length > 0;
  if (!hasInfo) {
    elements.slackWorkspaceInfo.hidden = true;
    elements.slackWorkspaceInfo.innerHTML = "";
    return;
  }

  const sendableCount = state.slack.channels.filter((channel) => channel.isMember).length;
  const workspace = state.slack.workspaceName || "워크스페이스 확인됨";
  const bot = state.slack.botUser || "bot";
  const channelText = state.slack.channels.length > 0
    ? `채널 ${sendableCount.toLocaleString("ko-KR")}개 선택 가능`
    : "저장된 연결 정보";
  const warningText = state.slack.channelWarnings.length ? state.slack.channelWarnings.join(" ") : "";

  elements.slackWorkspaceInfo.hidden = false;
  elements.slackWorkspaceInfo.innerHTML = `
    <strong>${escapeHtml(workspace)}</strong>
    <span>봇: ${escapeHtml(bot)}</span>
    <span>${escapeHtml(channelText)}</span>
    ${warningText ? `<span class="slack-warning">${escapeHtml(warningText)}</span>` : ""}
  `;
}

async function saveSlackConfig() {
  const botToken = elements.slackToken.value.trim();
  const channelId = elements.slackChannelSelect.value || elements.slackChannel.value.trim();
  const selected = getSelectedSlackChannel();

  elements.saveSlackConfig.disabled = true;
  elements.slackConfigStatus.textContent = "저장 중";

  try {
    const config = await postJson("/api/slack/config", {
      botToken,
      channelId,
      channelName: selected?.name || state.slack.channelName,
      teamName: state.slack.workspaceName,
      teamUrl: state.slack.workspaceUrl,
      botUser: state.slack.botUser,
    });
    applySlackConfig(config);
    elements.slackToken.value = "";
    elements.slackToken.placeholder = state.slack.maskedToken || "xoxb-...";
    renderSlackChannelOptions();
    renderSlackWorkspaceInfo();
    renderSlackConfigStatus("저장 완료. 이제 선택한 채널로만 발송됩니다.");
  } catch (error) {
    elements.slackConfigStatus.textContent = `저장 실패: ${error.message}`;
  } finally {
    elements.saveSlackConfig.disabled = false;
    updateSlackSendAvailability();
  }
}

function renderSlackConfigStatus(message) {
  if (message) {
    elements.slackConfigStatus.textContent = message;
    return;
  }
  if (state.slack.tokenDirty) {
    elements.slackConfigStatus.textContent = "새 Bot Token은 채널 확인 후 저장해야 적용됩니다.";
    return;
  }
  if (state.slack.configured) {
    const channelText = state.slack.channelName ? `#${state.slack.channelName}` : state.slack.channelId;
    const workspaceText = state.slack.workspaceName ? `${state.slack.workspaceName} / ` : "";
    elements.slackConfigStatus.textContent = `연결 정보 저장됨: ${workspaceText}${channelText} / ${state.slack.maskedToken}`;
    return;
  }
  if (state.slack.channelId && state.slack.savedChannelId !== state.slack.channelId) {
    elements.slackConfigStatus.textContent = "채널이 바뀌었습니다. 저장해야 이 채널로 발송할 수 있습니다.";
    return;
  }
  elements.slackConfigStatus.textContent = "Bot Token을 넣고 채널을 불러온 뒤 저장하면 발송할 수 있습니다.";
}

async function loadSlackTemplate() {
  try {
    const result = await fetchJson("/api/slack/template");
    applySlackTemplate(result);
    elements.slackTemplateStatus.textContent = "양식 저장됨";
  } catch (error) {
    elements.slackTemplateStatus.textContent = `양식 불러오기 실패: ${error.message}`;
  }
}

function applySlackTemplate(result) {
  state.slack.template = result.template || {};
  state.slack.templateDefaults = result.defaults || result.template || {};
  elements.slackTemplateMain.value = state.slack.template.main || "";
  elements.slackTemplateItem.value = state.slack.template.item || "";
}

async function saveSlackTemplate() {
  elements.saveSlackTemplateButton.disabled = true;
  elements.slackTemplateStatus.textContent = "양식 저장 중";

  try {
    const result = await postJson("/api/slack/template", {
      template: {
        main: elements.slackTemplateMain.value,
        item: elements.slackTemplateItem.value,
      },
    });
    applySlackTemplate(result);
    elements.slackTemplateStatus.textContent = "양식 저장 완료";
    await updateSlackDraft();
  } catch (error) {
    elements.slackTemplateStatus.textContent = `양식 저장 실패: ${error.message}`;
  } finally {
    elements.saveSlackTemplateButton.disabled = false;
  }
}

async function resetSlackTemplateToDefault() {
  const defaults = state.slack.templateDefaults || {};
  elements.slackTemplateMain.value = defaults.main || "";
  elements.slackTemplateItem.value = defaults.item || "";
  await saveSlackTemplate();
}

async function loadSlackCandidates() {
  const params = new URLSearchParams({
    minPriority: elements.slackMinPriority.value,
    region: elements.slackRegion.value,
    sort: elements.slackSort.value,
    limit: elements.slackLimit.value,
    unsentOnly: String(!elements.slackIncludeSent.checked),
  });

  state.slack.minPriority = elements.slackMinPriority.value;
  state.slack.region = elements.slackRegion.value;
  state.slack.sort = elements.slackSort.value;
  state.slack.limit = elements.slackLimit.value;
  state.slack.includeSent = elements.slackIncludeSent.checked;
  elements.slackSummary.textContent = "후보 불러오는 중";
  elements.slackCandidates.innerHTML = `<div class="empty">후보를 확인하고 있습니다.</div>`;
  setSlackMessageFromMrkdwn("");
  elements.slackConfirm.checked = false;
  elements.slackSendStatus.textContent = "";

  try {
    const result = await fetchJson(`/api/slack/candidates?${params.toString()}`);
    state.slack.candidates = result.rows || [];
    state.slack.selectedIds = new Set(
      state.slack.candidates.map((row) => row.news_id),
    );
    renderSlackCandidates();
    await updateSlackDraft();
  } catch (error) {
    state.slack.candidates = [];
    state.slack.selectedIds = new Set();
    elements.slackSummary.textContent = "후보 불러오기 실패";
    elements.slackCandidates.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
    setSlackMessageFromMrkdwn("후보를 불러오지 못했습니다.");
  } finally {
    updateSlackSendAvailability();
  }
}

function renderSlackCandidates() {
  const rows = state.slack.candidates;
  const selectedCount = state.slack.selectedIds.size;
  const sentCount = rows.filter((row) => row.slack_sent).length;
  const sentText = sentCount > 0 ? `, 발송완료 ${sentCount.toLocaleString("ko-KR")}개` : "";
  elements.slackSummary.textContent = `${rows.length.toLocaleString("ko-KR")}개 후보 중 ${selectedCount.toLocaleString("ko-KR")}개 선택${sentText}`;

  if (rows.length === 0) {
    elements.slackCandidates.innerHTML = `<div class="empty">아직 발송할 새 고우선순위 후보가 없습니다.</div>`;
    setSlackMessageFromMrkdwn("");
    return;
  }

  elements.slackCandidates.innerHTML = rows.map((row) => {
    const checked = state.slack.selectedIds.has(row.news_id) ? "checked" : "";
    const sentBadge = row.slack_sent
      ? `<span class="badge sent">발송완료 ${escapeHtml(formatDateTime(row.slack_sent_at))}</span>`
      : "";
    const candidateClass = row.slack_sent ? "sent" : "";
    return `
      <article class="candidate-card ${priorityClassFor(row.priority_score)} ${candidateClass}">
        <label class="candidate-check">
          <input type="checkbox" data-slack-id="${escapeAttribute(row.news_id)}" ${checked}>
          <span>${row.slack_sent ? "완료" : "선택"}</span>
        </label>
        <div class="candidate-body">
          <div class="news-meta">
            <span class="badge priority ${row.priority_score >= 88 ? "top" : "high"}">${escapeHtml(row.priority_label)} ${row.priority_score}</span>
            ${sentBadge}
            <span class="badge">${escapeHtml(row.main_category || "미분류")}</span>
            <span class="badge">${escapeHtml(row.region || "미분류")}</span>
            <span class="badge">${escapeHtml(row.published_date || "-")}</span>
          </div>
          <a class="news-title" href="${escapeAttribute(row.detail_url || "#")}" target="_blank" rel="noreferrer">${escapeHtml(row.title || "(제목 없음)")}</a>
          <p class="summary">${escapeHtml(trimSummary(row.summary || ""))}</p>
        </div>
      </article>
    `;
  }).join("");

  elements.slackCandidates.querySelectorAll("[data-slack-id]").forEach((input) => {
    input.addEventListener("change", () => {
      if (input.checked) {
        state.slack.selectedIds.add(input.dataset.slackId);
      } else {
        state.slack.selectedIds.delete(input.dataset.slackId);
      }
      elements.slackConfirm.checked = false;
      updateSlackDraft();
    });
  });
}

async function selectAllSlackCandidates() {
  state.slack.selectedIds = new Set(
    state.slack.candidates.map((row) => row.news_id),
  );
  elements.slackConfirm.checked = false;
  renderSlackCandidates();
  await updateSlackDraft();
}

async function clearSlackCandidateSelection() {
  state.slack.selectedIds = new Set();
  elements.slackConfirm.checked = false;
  renderSlackCandidates();
  await updateSlackDraft();
}

async function updateSlackDraft() {
  const ids = [...state.slack.selectedIds];
  const sentCount = state.slack.candidates.filter((row) => row.slack_sent).length;
  const sentText = sentCount > 0 ? `, 발송완료 ${sentCount.toLocaleString("ko-KR")}개` : "";
  elements.slackSummary.textContent = `${state.slack.candidates.length.toLocaleString("ko-KR")}개 후보 중 ${ids.length.toLocaleString("ko-KR")}개 선택${sentText}`;

  if (ids.length === 0) {
    setSlackMessageFromMrkdwn("");
    updateSlackSendAvailability();
    return;
  }

  try {
    const draft = await postJson("/api/slack/draft", { newsIds: ids, sort: state.slack.sort });
    setSlackMessageFromMrkdwn(draft.text || "");
  } catch (error) {
    setSlackMessageFromMrkdwn(`미리보기 실패: ${error.message}`);
  } finally {
    updateSlackSendAvailability();
  }
}

async function sendSlackMessage() {
  if (!elements.slackConfirm.checked) {
    elements.slackSendStatus.textContent = "먼저 발송 승인 체크를 해주세요.";
    return;
  }

  const newsIds = [...state.slack.selectedIds];
  if (newsIds.length === 0) {
    elements.slackSendStatus.textContent = "선택된 후보가 없습니다.";
    return;
  }

  const messageText = elements.slackMessage.value.trim();
  if (!messageText) {
    elements.slackSendStatus.textContent = "메시지 내용을 입력해주세요.";
    return;
  }

  elements.sendSlackButton.disabled = true;
  elements.slackSendStatus.textContent = "Slack으로 발송 중";

  try {
    const result = await postJson("/api/slack/send", { confirm: true, newsIds, messageText, sort: state.slack.sort });
    elements.slackSendStatus.textContent = `${Number(result.sent || 0).toLocaleString("ko-KR")}건 발송 완료`;
    elements.slackConfirm.checked = false;
    await loadSlackCandidates();
    await loadTodayCandidates();
  } catch (error) {
    elements.slackSendStatus.textContent = `발송 실패: ${error.message}`;
  } finally {
    updateSlackSendAvailability();
  }
}

function openSlackMessageModal() {
  elements.slackComposerLarge.innerHTML = elements.slackComposer.innerHTML;
  elements.slackMessageModal.hidden = false;
  document.body.classList.add("modal-open");
  elements.slackComposerLarge.focus();
}

function closeSlackMessageModal() {
  elements.slackComposer.innerHTML = elements.slackComposerLarge.innerHTML;
  syncSlackMessageFromComposer(elements.slackComposer, { keepApproval: true });
  elements.slackMessageModal.hidden = true;
  document.body.classList.remove("modal-open");
  elements.expandSlackMessageButton.focus();
}

function getActiveSlackEditor() {
  if (!elements.slackMessageModal.hidden) {
    return elements.slackComposerLarge;
  }
  return elements.slackComposer;
}

function setSlackMessageFromMrkdwn(text) {
  const html = mrkdwnToEditorHtml(text);
  elements.slackComposer.innerHTML = html;
  if (!elements.slackMessageModal.hidden) {
    elements.slackComposerLarge.innerHTML = html;
  }
  syncSlackMessageFromComposer(elements.slackComposer, { keepApproval: true });
}

function syncSlackMessageFromComposer(editor, options = {}) {
  elements.slackMessage.value = editorHtmlToMrkdwn(editor);
  if (!options.keepApproval) {
    elements.slackConfirm.checked = false;
  }
  updateSlackFormatState();
  updateSlackSendAvailability();
}

function applySlackFormat(format) {
  const editor = getActiveSlackEditor();
  editor.focus();

  if (format === "bold") execSlackCommand("bold");
  if (format === "italic") execSlackCommand("italic");
  if (format === "strike") execSlackCommand("strikeThrough");
  if (format === "code") toggleInlineCode();
  if (format === "quote") execSlackCommand("formatBlock", "blockquote");
  if (format === "bullet") execSlackCommand("insertUnorderedList");
  if (format === "numbered") execSlackCommand("insertOrderedList");
  if (format === "link") insertSlackLink();
  if (format?.startsWith("emoji-")) insertSlackEmoji(format.slice("emoji-".length));
  if (format === "red") insertSlackLabel("red");
  if (format === "yellow") insertSlackLabel("yellow");
  if (format === "green") insertSlackLabel("green");
  if (format === "divider") execSlackCommand("insertHTML", "<hr>");

  syncSlackMessageFromComposer(editor);
}

function execSlackCommand(command, value = null) {
  document.execCommand(command, false, value);
}

function toggleInlineCode() {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0);
  const selected = selection.toString() || "코드";
  const code = document.createElement("code");
  code.textContent = selected;
  range.deleteContents();
  range.insertNode(code);
  placeCursorAfter(code);
}

function insertSlackLink() {
  const selection = window.getSelection();
  const selected = selection?.toString().trim() || "링크텍스트";
  const url = selected.startsWith("http") ? selected : "https://";
  const label = selected.startsWith("http") ? "링크텍스트" : selected;
  document.execCommand("insertHTML", false, `<a href="${escapeAttribute(url)}">${escapeHtml(label)}</a>`);
}

function insertSlackLabel(kind) {
  const labels = {
    red: ["red", "중요"],
    yellow: ["yellow", "확인"],
    green: ["green", "완료"],
  };
  const [color, text] = labels[kind] || labels.yellow;
  document.execCommand("insertHTML", false, `<span data-slack-label="${color}">${escapeHtml(text)}</span>&nbsp;`);
}

function insertSlackEmoji(name) {
  const emoji = SLACK_EMOJIS[name];
  if (!emoji) return;
  document.execCommand("insertHTML", false, `${renderSlackEmojiHtml(name)}&nbsp;`);
}

function handleSlackEditorKeydown(event) {
  const editor = event.currentTarget;

  if (handleSlackShortcut(event, editor)) {
    return;
  }

  if (event.key === "Tab") {
    event.preventDefault();
    execSlackCommand(event.shiftKey ? "outdent" : "indent");
    syncSlackMessageFromComposer(editor);
    return;
  }

  if (event.key === " " && convertDashToList(editor)) {
    event.preventDefault();
    syncSlackMessageFromComposer(editor);
  }
}

function handleSlackShortcut(event, editor) {
  const key = event.key.toLowerCase();
  const command = event.ctrlKey || event.metaKey;
  if (!command) return false;

  if (key === "b" && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    execSlackCommand("bold");
  } else if (key === "i" && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    execSlackCommand("italic");
  } else if (key === "x" && event.shiftKey && !event.altKey) {
    event.preventDefault();
    execSlackCommand("strikeThrough");
  } else if ((key === "7" || event.code === "Digit7") && event.shiftKey && !event.altKey) {
    event.preventDefault();
    execSlackCommand("insertOrderedList");
  } else if ((key === "8" || event.code === "Digit8") && event.shiftKey && !event.altKey) {
    event.preventDefault();
    execSlackCommand("insertUnorderedList");
  } else if (key === "k" && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    insertSlackLink();
  } else {
    return false;
  }

  syncSlackMessageFromComposer(editor);
  return true;
}

function updateSlackFormatState() {
  const selection = window.getSelection();
  const editor = getActiveSlackEditor();
  const selectionInsideEditor = selection?.anchorNode && editor.contains(selection.anchorNode);
  const activeFormats = new Set();

  if (selectionInsideEditor) {
    if (document.queryCommandState("bold")) activeFormats.add("bold");
    if (document.queryCommandState("italic")) activeFormats.add("italic");
    if (document.queryCommandState("strikeThrough")) activeFormats.add("strike");
    if (document.queryCommandState("insertUnorderedList")) activeFormats.add("bullet");
    if (document.queryCommandState("insertOrderedList")) activeFormats.add("numbered");
    const blockName = String(document.queryCommandValue("formatBlock") || "").toLowerCase();
    if (blockName.includes("blockquote")) activeFormats.add("quote");
  }

  elements.formatButtons.forEach((button) => {
    const active = activeFormats.has(button.dataset.format);
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function convertDashToList(editor) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !editor.contains(selection.anchorNode)) return false;
  const block = getCurrentBlock(selection.anchorNode, editor);
  const text = block.textContent || "";
  if (text !== "-") return false;

  block.textContent = "";
  placeCursorInside(block);
  execSlackCommand("insertUnorderedList");
  return true;
}

function getCurrentBlock(node, editor) {
  let current = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  while (current && current !== editor) {
    if (["DIV", "P", "LI", "BLOCKQUOTE"].includes(current.nodeName)) return current;
    current = current.parentElement;
  }
  return editor;
}

function placeCursorInside(element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  range.collapse(false);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

function placeCursorAfter(node) {
  const range = document.createRange();
  range.setStartAfter(node);
  range.collapse(true);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

function handleSlackPaste(event) {
  event.preventDefault();
  const editor = event.currentTarget;
  const text = event.clipboardData?.getData("text/plain") || "";
  const pastedUrl = normalizeSlackPastedUrl(text.trim());
  if (pastedUrl && linkifySelectedSlackText(editor, pastedUrl)) {
    syncSlackMessageFromComposer(editor);
    return;
  }

  document.execCommand("insertText", false, text);
  syncSlackMessageFromComposer(editor);
}

function normalizeSlackPastedUrl(value) {
  if (/^https?:\/\/\S+$/i.test(value)) return value;
  if (/^www\.[^\s]+\.[^\s]+$/i.test(value)) return `https://${value}`;
  return "";
}

function linkifySelectedSlackText(editor, url) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return false;
  if (!editor.contains(selection.anchorNode) || !editor.contains(selection.focusNode)) return false;

  const label = selection.toString().trim();
  if (!label) return false;

  const range = selection.getRangeAt(0);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.textContent = label;
  range.deleteContents();
  range.insertNode(anchor);
  placeCursorAfter(anchor);
  return true;
}

function mrkdwnToEditorHtml(text) {
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  let html = "";
  let listType = "";

  const closeList = () => {
    if (!listType) return;
    html += listType === "ol" ? "</ol>" : "</ul>";
    listType = "";
  };

  for (const line of lines) {
    if (!line.trim()) {
      closeList();
      html += "<div><br></div>";
      continue;
    }

    if (line.trim() === "---") {
      closeList();
      html += "<hr>";
      continue;
    }

    const quote = line.match(/^>\s?(.*)$/);
    if (quote) {
      closeList();
      html += `<blockquote>${mrkdwnInlineToHtml(quote[1])}</blockquote>`;
      continue;
    }

    const bullet = line.match(/^\s*(?:•|-)\s+(.*)$/);
    if (bullet) {
      if (listType !== "ul") {
        closeList();
        html += "<ul>";
        listType = "ul";
      }
      html += `<li>${mrkdwnInlineToHtml(bullet[1])}</li>`;
      continue;
    }

    const numbered = line.match(/^\s*(\d+)\.\s+(.*)$/);
    if (numbered) {
      if (listType !== "ol") {
        closeList();
        html += "<ol>";
        listType = "ol";
      }
      html += `<li>${mrkdwnInlineToHtml(numbered[2])}</li>`;
      continue;
    }

    closeList();
    html += `<div>${mrkdwnInlineToHtml(line)}</div>`;
  }

  closeList();
  return html || "<div><br></div>";
}

function mrkdwnInlineToHtml(value) {
  return escapeHtml(value)
    .replace(/:red_circle:\s*\*\[([^\]]+)\]\*/g, '<span data-slack-label="red">$1</span>')
    .replace(/:large_yellow_circle:\s*\*\[([^\]]+)\]\*/g, '<span data-slack-label="yellow">$1</span>')
    .replace(/:large_green_circle:\s*\*\[([^\]]+)\]\*/g, '<span data-slack-label="green">$1</span>')
    .replace(/:red_circle:\s*/g, '<span data-slack-label="red">중요</span> ')
    .replace(/:large_yellow_circle:\s*/g, '<span data-slack-label="yellow">확인</span> ')
    .replace(/:large_green_circle:\s*/g, '<span data-slack-label="green">완료</span> ')
    .replace(/:([a-z0-9_+-]+):/g, (match, name) => (SLACK_EMOJIS[name] ? renderSlackEmojiHtml(name) : match))
    .replace(/&lt;(https?:\/\/[^|&]+)\|([^&]+)&gt;/g, '<a href="$1">$2</a>')
    .replace(/&lt;(https?:\/\/[^&]+)&gt;/g, '<a href="$1">$1</a>')
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*([^*\n]+)\*/g, "<strong>$1</strong>")
    .replace(/_([^_\n]+)_/g, "<em>$1</em>")
    .replace(/~([^~\n]+)~/g, "<s>$1</s>");
}

function editorHtmlToMrkdwn(editor) {
  const lines = [];
  editor.childNodes.forEach((node) => serializeBlockNode(node, lines, 0));
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function serializeBlockNode(node, lines, depth) {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent.trim();
    if (text) lines.push(escapeSlackText(text));
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;

  const tag = node.tagName;
  if (tag === "BR") {
    lines.push("");
    return;
  }
  if (tag === "HR") {
    lines.push("---");
    return;
  }
  if (tag === "UL" || tag === "OL") {
    Array.from(node.children).forEach((child, index) => {
      if (child.tagName !== "LI") return;
      const marker = tag === "UL" ? "• " : `${index + 1}. `;
      const text = serializeInlineChildren(child, true);
      lines.push(`${"  ".repeat(depth)}${marker}${text}`);
      Array.from(child.children)
        .filter((nested) => nested.tagName === "UL" || nested.tagName === "OL")
        .forEach((nested) => serializeBlockNode(nested, lines, depth + 1));
    });
    return;
  }
  if (tag === "LI") {
    lines.push(`${"  ".repeat(depth)}• ${serializeInlineChildren(node, true)}`);
    return;
  }
  if (tag === "BLOCKQUOTE") {
    const text = serializeInlineChildren(node, false);
    text.split("\n").forEach((line) => lines.push(`> ${line}`));
    return;
  }

  const text = serializeInlineChildren(node, false);
  if (text) {
    lines.push(text);
  } else if (tag === "DIV" || tag === "P") {
    lines.push("");
  }
}

function serializeInlineChildren(element, skipNestedLists) {
  return Array.from(element.childNodes)
    .filter((child) => !(skipNestedLists && child.nodeType === Node.ELEMENT_NODE && ["UL", "OL"].includes(child.tagName)))
    .map(serializeInlineNode)
    .join("")
    .replace(/\u00a0/g, " ")
    .trim();
}

function serializeInlineNode(node) {
  if (node.nodeType === Node.TEXT_NODE) return escapeSlackText(node.textContent);
  if (node.nodeType !== Node.ELEMENT_NODE) return "";

  const tag = node.tagName;
  if (tag === "BR") return "\n";
  if (tag === "STRONG" || tag === "B") return `*${serializeInlineChildren(node, false)}*`;
  if (tag === "EM" || tag === "I") return `_${serializeInlineChildren(node, false)}_`;
  if (tag === "S" || tag === "STRIKE") return `~${serializeInlineChildren(node, false)}~`;
  if (tag === "CODE") return `\`${node.textContent || ""}\``;
  if (tag === "A") {
    const href = node.getAttribute("href") || "";
    const label = serializeInlineChildren(node, false) || href;
    return href ? `<${href}|${label}>` : label;
  }
  if (tag === "SPAN" && node.dataset.slackEmoji) {
    return `:${node.dataset.slackEmoji}:`;
  }
  if (tag === "SPAN" && node.dataset.slackLabel) {
    const icon = {
      red: ":red_circle:",
      yellow: ":large_yellow_circle:",
      green: ":large_green_circle:",
    }[node.dataset.slackLabel] || "";
    return `${icon} *[${node.textContent.trim()}]*`;
  }
  if (tag === "UL" || tag === "OL") return "";
  return serializeInlineChildren(node, false);
}

function renderSlackEmojiHtml(name) {
  const emoji = SLACK_EMOJIS[name];
  if (!emoji) return `:${escapeHtml(name)}:`;
  return `<span data-slack-emoji="${escapeAttribute(name)}" title="${escapeAttribute(emoji.label)}" aria-label="${escapeAttribute(emoji.label)}" contenteditable="false">${emoji.glyph}</span>`;
}

function escapeSlackText(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function updateSlackSendAvailability() {
  const canSend =
    state.slack.configured &&
    state.slack.selectedIds.size > 0 &&
    elements.slackMessage.value.trim().length > 0 &&
    elements.slackConfirm.checked;
  elements.sendSlackButton.disabled = !canSend;
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    cache: "no-store",
    ...options,
    headers: {
      ...(options.headers || {}),
    },
  });
  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload.error || "요청 실패");
    error.code = payload.code || "";
    error.neededScope = payload.neededScope || "";
    error.detail = payload.detail || "";
    throw error;
  }
  return payload;
}

async function postJson(url, body) {
  return fetchJson(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify(body),
  });
}

function renderStats(stats) {
  elements.dbStatus.textContent = `DB ${stats.total.toLocaleString("ko-KR")}건`;
  elements.totalCount.textContent = stats.total.toLocaleString("ko-KR");
  elements.highCount.textContent = stats.highPriority.toLocaleString("ko-KR");
  elements.latestDate.textContent = stats.latestDate || "-";

  const latestRun = stats.recentRuns?.[0];
  elements.lastRun.textContent = latestRun
    ? `최근 실행 ${formatDateTime(latestRun.ended_at || latestRun.started_at)}`
    : "실행 기록 없음";

  renderCategoryOptions(stats.categories || []);
  renderRegionOptions(stats.regions || []);
  renderSlackRegionOptions(stats.regions || []);
  renderBreakdown(stats.categories || []);
  renderRegionBreakdown(stats.regions || []);
}

function renderCategoryOptions(categories) {
  const current = elements.categorySelect.value || "all";
  elements.categorySelect.innerHTML = `<option value="all">전체</option>${categories
    .map((item) => `<option value="${escapeHtml(item.name)}">${escapeHtml(item.name)} (${item.count})</option>`)
    .join("")}`;
  elements.categorySelect.value = categories.some((item) => item.name === current) ? current : "all";
}

function renderBreakdown(categories) {
  elements.categoryBreakdown.innerHTML = categories
    .map((item) => `
      <div class="breakdown-row">
        <span title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</span>
        <strong>${Number(item.count).toLocaleString("ko-KR")}</strong>
      </div>
    `)
    .join("");
}

function renderRegionOptions(regions) {
  const current = elements.regionSelect.value || "all";
  elements.regionSelect.innerHTML = `<option value="all">전체</option>${regions
    .map((item) => `<option value="${escapeHtml(item.name)}">${escapeHtml(item.name)} (${item.count})</option>`)
    .join("")}`;
  elements.regionSelect.value = regions.some((item) => item.name === current) ? current : "all";
}

function renderSlackRegionOptions(regions) {
  const current = elements.slackRegion.value || state.slack.region || "all";
  elements.slackRegion.innerHTML = `<option value="all">전체</option>${regions
    .map((item) => `<option value="${escapeHtml(item.name)}">${escapeHtml(item.name)} (${item.count})</option>`)
    .join("")}`;
  elements.slackRegion.value = regions.some((item) => item.name === current) ? current : "all";
  state.slack.region = elements.slackRegion.value;
}

function renderRegionBreakdown(regions) {
  elements.regionBreakdown.innerHTML = regions
    .slice(0, 12)
    .map((item) => `
      <div class="breakdown-row">
        <span title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</span>
        <strong>${Number(item.count).toLocaleString("ko-KR")}</strong>
      </div>
    `)
    .join("");
}

function renderNews(rows, total) {
  elements.resultSummary.textContent = `${total.toLocaleString("ko-KR")}건 표시`;

  if (rows.length === 0) {
    elements.newsList.innerHTML = `<div class="empty">조건에 맞는 뉴스가 없습니다.</div>`;
    return;
  }

  elements.newsList.innerHTML = rows.map(renderCard).join("");
}

function renderCard(row) {
  const priorityClass = priorityClassFor(row.priority_score);
  const priorityBadgeClass = row.priority_score >= 88 ? "top" : row.priority_score >= 70 ? "high" : "";
  const tags = splitTags(row.auto_tags || row.tags)
    .slice(0, 6)
    .map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`)
    .join("");
  const url = row.detail_url || "#";

  return `
    <article class="news-card ${priorityClass}">
      <div class="priority-bar" aria-hidden="true"></div>
      <div class="news-body">
        <div class="news-meta">
          <span class="badge priority ${priorityBadgeClass}">${escapeHtml(row.priority_label)} ${row.priority_score}</span>
          <span class="badge">${escapeHtml(row.main_category || "미분류")}</span>
          <span class="badge">${escapeHtml(row.region || "미분류")}</span>
          <span class="badge">${escapeHtml(row.source || "-")}</span>
          <span class="badge">${escapeHtml(row.published_date || "-")}</span>
        </div>
        <a class="news-title" href="${escapeAttribute(url)}" target="_blank" rel="noreferrer">${escapeHtml(row.title || "(제목 없음)")}</a>
        <p class="summary">${escapeHtml(trimSummary(row.summary || ""))}</p>
        <div class="tag-row">
          <span class="tag">${escapeHtml(row.priority_reason || "우선순위")}</span>
          ${tags}
        </div>
      </div>
    </article>
  `;
}

function priorityClassFor(score) {
  if (score >= 94) return "priority-100";
  if (score >= 88) return "priority-88";
  if (score >= 70) return "priority-70";
  if (score >= 45) return "priority-45";
  return "priority-low";
}

function splitTags(value) {
  return String(value || "")
    .split(/[,#]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function trimSummary(value, maxLength = 190) {
  const text = String(value).replace(/\s+/g, " ").trim();
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
}

function formatDateTime(value) {
  if (!value) return "-";
  const normalized = String(value).replace("T", " ").replace(/\.\d+Z?$/, "");
  return normalized.slice(0, 16);
}

function debounce(fn, delay) {
  let timeout = null;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), delay);
  };
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/`/g, "&#96;");
}
