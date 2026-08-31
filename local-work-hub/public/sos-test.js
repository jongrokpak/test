(() => {
  const root = document.querySelector("#testTab");
  if (!root) return;

  const STORAGE_KEY = "workhub:sos-schedule:test:v1";
  const LEGACY_STORAGE_KEY = "course-schedule-app:v1";
  const ENDING_SOON_DAYS = 14;
  const DAY_MS = 24 * 60 * 60 * 1000;

  const state = {
    schedules: [],
    filter: "all",
    group: "all",
    search: "",
    sortBy: "status",
  };

  const els = {
    todayLabel: root.querySelector("#sosTodayLabel"),
    form: root.querySelector("#sosScheduleForm"),
    editingId: root.querySelector("#sosEditingId"),
    formTitle: root.querySelector("#sosFormTitle"),
    courseName: root.querySelector("#sosCourseName"),
    startDate: root.querySelector("#sosStartDate"),
    endDate: root.querySelector("#sosEndDate"),
    manager: root.querySelector("#sosManager"),
    memo: root.querySelector("#sosMemo"),
    saveButton: root.querySelector("#sosSaveButton"),
    cancelEditButton: root.querySelector("#sosCancelEditButton"),
    bulkInput: root.querySelector("#sosBulkInput"),
    bulkImportButton: root.querySelector("#sosBulkImportButton"),
    sampleButton: root.querySelector("#sosSampleButton"),
    importMessage: root.querySelector("#sosImportMessage"),
    exportButton: root.querySelector("#sosExportButton"),
    importButton: root.querySelector("#sosImportButton"),
    importInput: root.querySelector("#sosImportInput"),
    transferMessage: root.querySelector("#sosTransferMessage"),
    focusMeta: root.querySelector("#sosFocusMeta"),
    focusList: root.querySelector("#sosFocusList"),
    summaryCards: Array.from(root.querySelectorAll(".sos-summary-card")),
    groupSelect: root.querySelector("#sosGroupSelect"),
    sortSelect: root.querySelector("#sosSortSelect"),
    searchInput: root.querySelector("#sosSearchInput"),
    listTitle: root.querySelector("#sosListTitle"),
    listMeta: root.querySelector("#sosListMeta"),
    emptyState: root.querySelector("#sosEmptyState"),
    scheduleRows: root.querySelector("#sosScheduleRows"),
    counts: {
      all: root.querySelector("#sosCountAll"),
      active: root.querySelector("#sosCountActive"),
      endingWeek: root.querySelector("#sosCountEndingWeek"),
      endingSoon: root.querySelector("#sosCountEndingSoon"),
      ended: root.querySelector("#sosCountEnded"),
    },
  };

  const filterLabels = {
    all: "전체 일정",
    active: "진행중",
    endingWeek: "이번 주 종료",
    endingSoon: "종료 예정",
    ended: "종료됨",
  };

  init();

  function init() {
    state.schedules = loadSchedules();
    els.todayLabel.textContent = formatDate(toISODate(new Date()), { compact: true });
    bindEvents();
    render();
  }

  function bindEvents() {
    els.form.addEventListener("submit", handleFormSubmit);
    els.cancelEditButton.addEventListener("click", resetForm);
    els.bulkImportButton.addEventListener("click", handleBulkImport);
    els.sampleButton.addEventListener("click", insertSample);
    els.exportButton.addEventListener("click", exportData);
    els.importButton.addEventListener("click", () => els.importInput.click());
    els.importInput.addEventListener("change", importData);

    els.summaryCards.forEach((button) => {
      button.addEventListener("click", () => {
        state.filter = button.dataset.sosFilter;
        render();
      });
    });

    els.groupSelect.addEventListener("change", (event) => {
      state.group = event.target.value;
      renderList();
    });

    els.sortSelect.addEventListener("change", (event) => {
      state.sortBy = event.target.value;
      renderList();
    });

    els.searchInput.addEventListener("input", debounce((event) => {
      state.search = normalizeText(event.target.value).toLowerCase();
      renderList();
    }, 160));
  }

  function loadSchedules() {
    const current = readStoredSchedules(STORAGE_KEY);
    if (current.length) return current;
    return readStoredSchedules(LEGACY_STORAGE_KEY);
  }

  function readStoredSchedules(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      const rows = Array.isArray(parsed) ? parsed : parsed.schedules;
      if (!Array.isArray(rows)) return [];
      return rows.map(normalizeImportedSchedule).filter(Boolean);
    } catch {
      return [];
    }
  }

  function saveSchedules() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.schedules));
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    const schedule = getScheduleFromForm();
    if (!schedule) return;

    upsertSchedule(schedule, els.editingId.value || null);
    saveSchedules();
    resetForm();
    render();
  }

  function getScheduleFromForm() {
    const courseName = normalizeCourseName(els.courseName.value);
    const startDate = parseDateValue(els.startDate.value);
    const endDate = parseDateValue(els.endDate.value);

    if (!courseName || !startDate || !endDate) {
      setMessage(els.importMessage, "과정명, 시작일, 종료일을 확인해주세요.", "error");
      return null;
    }

    if (compareISODate(startDate, endDate) > 0) {
      setMessage(els.importMessage, "종료일이 시작일보다 빠릅니다.", "error");
      els.endDate.focus();
      return null;
    }

    return {
      id: createId(),
      courseName,
      normalizedKey: createCourseKey(courseName),
      startDate,
      endDate,
      manager: normalizeText(els.manager.value),
      memo: normalizeText(els.memo.value),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  function upsertSchedule(nextSchedule, editingId = null) {
    const now = new Date().toISOString();

    if (editingId) {
      state.schedules = state.schedules.map((schedule) => {
        if (schedule.id !== editingId) return schedule;
        return {
          ...schedule,
          ...nextSchedule,
          id: schedule.id,
          createdAt: schedule.createdAt,
          updatedAt: now,
        };
      });
      return;
    }

    const duplicate = state.schedules.find((schedule) => (
      schedule.normalizedKey === nextSchedule.normalizedKey &&
      schedule.startDate === nextSchedule.startDate &&
      schedule.endDate === nextSchedule.endDate
    ));

    if (duplicate) {
      state.schedules = state.schedules.map((schedule) => {
        if (schedule.id !== duplicate.id) return schedule;
        return {
          ...schedule,
          courseName: nextSchedule.courseName,
          manager: nextSchedule.manager || schedule.manager,
          memo: mergeMemo(schedule.memo, nextSchedule.memo),
          updatedAt: now,
        };
      });
      return;
    }

    state.schedules = [...state.schedules, nextSchedule];
  }

  function handleBulkImport() {
    const rows = parseBulkText(els.bulkInput.value);
    if (!rows.length) {
      setMessage(els.importMessage, "반영할 일정을 찾지 못했습니다.", "error");
      return;
    }

    rows.forEach((row) => upsertSchedule(row));
    saveSchedules();
    els.bulkInput.value = "";
    setMessage(els.importMessage, `${rows.length.toLocaleString("ko-KR")}개 일정이 반영되었습니다.`, "success");
    render();
  }

  function insertSample() {
    els.bulkInput.value = [
      "UXUI 12기\t2026.06.01\t2026.06.26\t김담당",
      "AI 실무 4기 2026-06-10 2026-06-24 박담당",
      "BX 디자인 3기\t2026/07/01\t2026/07/19\t이담당\t강의실 A",
    ].join("\n");
    els.bulkInput.focus();
  }

  function exportData() {
    if (!state.schedules.length) {
      setMessage(els.transferMessage, "내보낼 일정이 없습니다.", "error");
      return;
    }

    const payload = {
      app: "workhub-sos-schedule-test",
      version: 1,
      exportedAt: new Date().toISOString(),
      schedules: state.schedules,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sos-clinic-schedules-${toISODate(new Date())}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setMessage(els.transferMessage, `${state.schedules.length.toLocaleString("ko-KR")}개 일정을 내보냈습니다.`, "success");
  }

  function importData(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.addEventListener("load", () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const rows = Array.isArray(parsed) ? parsed : parsed.schedules;
        if (!Array.isArray(rows)) {
          throw new Error("일정 목록을 찾지 못했습니다.");
        }

        const schedules = rows.map(normalizeImportedSchedule).filter(Boolean);
        if (!schedules.length) {
          throw new Error("가져올 수 있는 일정이 없습니다.");
        }

        schedules.forEach((schedule) => upsertSchedule(schedule));
        saveSchedules();
        render();
        setMessage(els.transferMessage, `${schedules.length.toLocaleString("ko-KR")}개 일정을 가져왔습니다.`, "success");
      } catch (error) {
        setMessage(els.transferMessage, `가져오기 실패: ${error.message}`, "error");
      } finally {
        els.importInput.value = "";
      }
    });
    reader.addEventListener("error", () => {
      setMessage(els.transferMessage, "파일을 읽지 못했습니다.", "error");
      els.importInput.value = "";
    });
    reader.readAsText(file, "utf-8");
  }

  function parseBulkText(text) {
    return String(text || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map(parseScheduleLine)
      .filter(Boolean)
      .map((row) => ({
        id: createId(),
        courseName: row.courseName,
        normalizedKey: createCourseKey(row.courseName),
        startDate: row.startDate,
        endDate: row.endDate,
        manager: row.manager || "",
        memo: row.memo || "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));
  }

  function parseScheduleLine(line) {
    if (isLikelyHeader(line)) return null;

    const tabRow = parseTabLine(line);
    if (tabRow) return tabRow;

    const dateMatches = findDateMatches(line);
    if (!dateMatches.length) return null;

    const first = dateMatches[0];
    const second = dateMatches[1] || first;
    const courseName = normalizeCourseName(line.slice(0, first.index));
    const startDate = parseDateValue(first.text);
    const endDate = parseDateValue(second.text);
    const tail = normalizeText(line.slice(second.index + second.text.length));

    if (!courseName || !startDate || !endDate) return null;
    return normalizeParsedRow({ courseName, startDate, endDate, manager: tail, memo: "" });
  }

  function parseTabLine(line) {
    if (!line.includes("\t")) return null;

    const cells = line
      .split("\t")
      .map(normalizeText)
      .filter(Boolean);
    const dateIndexes = cells
      .map((cell, index) => (parseDateValue(cell) ? index : -1))
      .filter((index) => index >= 0);

    if (!dateIndexes.length) return null;

    const startIndex = dateIndexes[0];
    const endIndex = dateIndexes[1] || dateIndexes[0];
    const courseName = normalizeCourseName(cells.slice(0, startIndex).join(" "));
    const startDate = parseDateValue(cells[startIndex]);
    const endDate = parseDateValue(cells[endIndex]);
    const manager = cells[endIndex + 1] || "";
    const memo = cells.slice(endIndex + 2).join(" / ");

    if (!courseName || !startDate || !endDate) return null;
    return normalizeParsedRow({ courseName, startDate, endDate, manager, memo });
  }

  function normalizeParsedRow(row) {
    if (compareISODate(row.startDate, row.endDate) > 0) {
      return { ...row, startDate: row.endDate, endDate: row.startDate };
    }
    return row;
  }

  function normalizeImportedSchedule(item) {
    const courseName = normalizeCourseName(item?.courseName);
    const startDate = parseDateValue(item?.startDate);
    const endDate = parseDateValue(item?.endDate);
    if (!courseName || !startDate || !endDate) return null;

    return {
      id: item?.id || createId(),
      courseName,
      normalizedKey: createCourseKey(courseName),
      startDate,
      endDate,
      manager: normalizeText(item?.manager),
      memo: normalizeText(item?.memo),
      createdAt: item?.createdAt || new Date().toISOString(),
      updatedAt: item?.updatedAt || new Date().toISOString(),
    };
  }

  function render() {
    renderSummary();
    renderFilterState();
    renderGroupSelect();
    renderFocus();
    renderList();
  }

  function renderSummary() {
    const counts = {
      all: state.schedules.length,
      active: 0,
      endingWeek: 0,
      endingSoon: 0,
      ended: 0,
    };

    state.schedules.forEach((schedule) => {
      const flags = getScheduleFlags(schedule);
      if (flags.active) counts.active += 1;
      if (flags.endingWeek) counts.endingWeek += 1;
      if (flags.endingSoon) counts.endingSoon += 1;
      if (flags.ended) counts.ended += 1;
    });

    Object.entries(counts).forEach(([key, value]) => {
      els.counts[key].textContent = value.toLocaleString("ko-KR");
    });
  }

  function renderFilterState() {
    els.summaryCards.forEach((button) => {
      button.classList.toggle("active", button.dataset.sosFilter === state.filter);
    });
    els.listTitle.textContent = filterLabels[state.filter] || filterLabels.all;
  }

  function renderFocus() {
    const focusItems = [...state.schedules]
      .filter((schedule) => {
        const flags = getScheduleFlags(schedule);
        return flags.active || flags.endingWeek || flags.endingSoon;
      })
      .sort((left, right) => {
        const rank = getStatusRank(left) - getStatusRank(right);
        if (rank !== 0) return rank;
        return compareISODate(left.endDate, right.endDate);
      })
      .slice(0, 3);

    els.focusMeta.textContent = focusItems.length
      ? `${focusItems.length}개 우선 확인, 전체 ${state.schedules.length.toLocaleString("ko-KR")}개 일정`
      : "진행중이거나 종료가 가까운 일정이 없습니다.";

    if (!focusItems.length) {
      els.focusList.innerHTML = `<div class="sos-focus-empty">우선 확인할 일정이 없습니다.</div>`;
      return;
    }

    els.focusList.replaceChildren(...focusItems.map(createFocusCard));
  }

  function createFocusCard(schedule) {
    const card = document.createElement("article");
    card.className = "sos-focus-card";

    const badge = document.createElement("span");
    const primaryBadge = getBadges(schedule)[0];
    badge.className = `sos-badge ${primaryBadge.key}`;
    badge.textContent = primaryBadge.label;

    const name = document.createElement("strong");
    name.textContent = schedule.courseName;

    const period = document.createElement("small");
    period.textContent = `${formatDate(schedule.startDate)} - ${formatDate(schedule.endDate)}`;

    const manager = document.createElement("span");
    manager.textContent = schedule.manager ? `담당 ${schedule.manager}` : "담당 미지정";

    card.append(badge, name, period, manager);
    return card;
  }

  function renderGroupSelect() {
    const groups = Array.from(new Set(state.schedules.map((schedule) => getCourseGroup(schedule.courseName))))
      .sort((left, right) => left.localeCompare(right, "ko"));

    if (state.group !== "all" && !groups.includes(state.group)) {
      state.group = "all";
    }

    const options = [createOption("all", "전체 그룹"), ...groups.map((group) => createOption(group, group))];
    els.groupSelect.replaceChildren(...options);
    els.groupSelect.value = state.group;
  }

  function renderList() {
    const items = getVisibleSchedules();
    els.listMeta.textContent = `${items.length.toLocaleString("ko-KR")}개 과정`;
    els.emptyState.classList.toggle("visible", items.length === 0);
    els.scheduleRows.replaceChildren(...items.map(createScheduleRow));
  }

  function getVisibleSchedules() {
    return state.schedules
      .filter((schedule) => getScheduleFlags(schedule)[state.filter])
      .filter((schedule) => state.group === "all" || getCourseGroup(schedule.courseName) === state.group)
      .filter(matchesSearch)
      .sort(sortSchedules);
  }

  function matchesSearch(schedule) {
    if (!state.search) return true;
    const haystack = [
      schedule.courseName,
      schedule.manager,
      schedule.memo,
      schedule.startDate,
      schedule.endDate,
      getCourseGroup(schedule.courseName),
    ].join(" ").toLowerCase();
    return haystack.includes(state.search);
  }

  function sortSchedules(left, right) {
    if (state.sortBy === "courseName") return left.courseName.localeCompare(right.courseName, "ko");
    if (state.sortBy === "startDate") return compareISODate(left.startDate, right.startDate);
    if (state.sortBy === "endDate") return compareISODate(left.endDate, right.endDate);
    if (state.sortBy === "updatedAt") return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();

    const statusRank = getStatusRank(left) - getStatusRank(right);
    if (statusRank !== 0) return statusRank;
    return compareISODate(left.endDate, right.endDate);
  }

  function createScheduleRow(schedule) {
    const tr = document.createElement("tr");

    const statusCell = document.createElement("td");
    const statusStack = document.createElement("div");
    statusStack.className = "sos-status-stack";
    getBadges(schedule).forEach((badge) => {
      const badgeEl = document.createElement("span");
      badgeEl.className = `sos-badge ${badge.key}`;
      badgeEl.textContent = badge.label;
      statusStack.append(badgeEl);
    });
    statusCell.append(statusStack);

    const nameCell = document.createElement("td");
    const name = document.createElement("span");
    name.className = "sos-course-name";
    name.textContent = schedule.courseName;
    const sub = document.createElement("span");
    sub.className = "sos-course-sub";
    sub.textContent = `그룹 ${getCourseGroup(schedule.courseName)} · 수정 ${formatDateTime(schedule.updatedAt)}`;
    nameCell.append(name, sub);

    const periodCell = document.createElement("td");
    periodCell.textContent = `${formatDate(schedule.startDate)} - ${formatDate(schedule.endDate)}`;
    const days = document.createElement("span");
    days.className = "sos-period-sub";
    days.textContent = getPeriodSummary(schedule);
    periodCell.append(days);

    const managerCell = document.createElement("td");
    managerCell.className = "sos-manager-cell";
    managerCell.textContent = schedule.manager || "-";

    const memoCell = document.createElement("td");
    memoCell.className = "sos-memo-cell";
    memoCell.textContent = schedule.memo || "-";

    const actionCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "sos-row-actions";
    actions.append(
      createActionButton("수정", () => startEdit(schedule.id)),
      createActionButton("삭제", () => deleteSchedule(schedule.id), "danger"),
    );
    actionCell.append(actions);

    tr.append(statusCell, nameCell, periodCell, managerCell, memoCell, actionCell);
    return tr;
  }

  function createActionButton(label, onClick, extraClass = "") {
    const button = document.createElement("button");
    button.className = `sos-action-button ${extraClass}`.trim();
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", onClick);
    return button;
  }

  function startEdit(id) {
    const schedule = state.schedules.find((item) => item.id === id);
    if (!schedule) return;

    els.editingId.value = schedule.id;
    els.courseName.value = schedule.courseName;
    els.startDate.value = schedule.startDate;
    els.endDate.value = schedule.endDate;
    els.manager.value = schedule.manager || "";
    els.memo.value = schedule.memo || "";
    els.formTitle.textContent = "일정 수정";
    els.saveButton.textContent = "저장";
    els.cancelEditButton.classList.remove("sos-hidden");
    els.courseName.focus();
  }

  function resetForm() {
    els.form.reset();
    els.editingId.value = "";
    els.formTitle.textContent = "일정 추가";
    els.saveButton.textContent = "추가";
    els.cancelEditButton.classList.add("sos-hidden");
    setMessage(els.importMessage, "", "");
  }

  function deleteSchedule(id) {
    const schedule = state.schedules.find((item) => item.id === id);
    if (!schedule) return;

    if (!window.confirm(`"${schedule.courseName}" 일정을 삭제할까요?`)) return;
    state.schedules = state.schedules.filter((item) => item.id !== id);
    saveSchedules();
    if (els.editingId.value === id) resetForm();
    render();
  }

  function getScheduleFlags(schedule) {
    const today = toISODate(new Date());
    const week = getWeekRange();
    const daysUntilEnd = getDaysUntilEnd(schedule, today);
    const ended = compareISODate(schedule.endDate, today) < 0;
    const active = compareISODate(schedule.startDate, today) <= 0 && compareISODate(schedule.endDate, today) >= 0;
    const endingWeek = !ended && compareISODate(schedule.endDate, week.start) >= 0 && compareISODate(schedule.endDate, week.end) <= 0;
    const endingSoon = !ended && !endingWeek && daysUntilEnd >= 0 && daysUntilEnd <= ENDING_SOON_DAYS;
    const upcoming = compareISODate(schedule.startDate, today) > 0;

    return {
      all: true,
      active,
      endingWeek,
      endingSoon,
      upcoming,
      ended,
    };
  }

  function getBadges(schedule) {
    const flags = getScheduleFlags(schedule);
    if (flags.ended) return [{ key: "ended", label: "종료됨" }];

    const badges = [];
    if (flags.active) badges.push({ key: "active", label: "진행중" });
    if (flags.endingWeek) badges.push({ key: "endingWeek", label: "이번 주 종료" });
    if (flags.endingSoon) badges.push({ key: "endingSoon", label: "종료 예정" });
    if (!badges.length) badges.push({ key: "upcoming", label: flags.upcoming ? "시작 예정" : "확인 필요" });
    return badges;
  }

  function getStatusRank(schedule) {
    const flags = getScheduleFlags(schedule);
    if (flags.endingWeek) return 1;
    if (flags.active) return 2;
    if (flags.endingSoon) return 3;
    if (flags.upcoming) return 4;
    if (flags.ended) return 5;
    return 6;
  }

  function getPeriodSummary(schedule) {
    const today = toISODate(new Date());
    const daysUntilStart = Math.floor((parseISODate(schedule.startDate) - parseISODate(today)) / DAY_MS);
    const daysUntilEnd = getDaysUntilEnd(schedule, today);

    if (daysUntilEnd < 0) return `${Math.abs(daysUntilEnd)}일 전 종료`;
    if (daysUntilStart > 0) return `${daysUntilStart}일 후 시작`;
    if (daysUntilEnd === 0) return "오늘 종료";
    return `${daysUntilEnd}일 남음`;
  }

  function getDaysUntilEnd(schedule, today) {
    return Math.floor((parseISODate(schedule.endDate) - parseISODate(today)) / DAY_MS);
  }

  function getWeekRange() {
    const today = parseISODate(toISODate(new Date()));
    const day = today.getDay() || 7;
    const start = new Date(today);
    start.setDate(today.getDate() - day + 1);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { start: toISODate(start), end: toISODate(end) };
  }

  function findDateMatches(line) {
    const pattern = /(\d{4}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일?|\d{4}[./-]\d{1,2}[./-]\d{1,2}|\d{8}|\d{1,2}[./-]\d{1,2})/g;
    const matches = [];
    let match = pattern.exec(line);
    while (match) {
      matches.push({ text: match[0], index: match.index });
      match = pattern.exec(line);
    }
    return matches;
  }

  function parseDateValue(value) {
    const text = normalizeText(value);
    if (!text) return "";

    const korean = text.match(/^(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일?$/);
    if (korean) return makeISODate(korean[1], korean[2], korean[3]);

    const compact = text.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (compact) return makeISODate(compact[1], compact[2], compact[3]);

    const full = text.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
    if (full) return makeISODate(full[1], full[2], full[3]);

    const short = text.match(/^(\d{1,2})[./-](\d{1,2})$/);
    if (short) return makeISODate(new Date().getFullYear(), short[1], short[2]);

    return "";
  }

  function makeISODate(year, month, day) {
    const date = new Date(Number(year), Number(month) - 1, Number(day));
    if (
      date.getFullYear() !== Number(year) ||
      date.getMonth() !== Number(month) - 1 ||
      date.getDate() !== Number(day)
    ) {
      return "";
    }
    return toISODate(date);
  }

  function normalizeCourseName(value) {
    let text = normalizeText(value);
    if (!text) return "";

    text = text.replace(/\s*[,/|]\s*/g, " / ");
    const parts = text
      .split(" / ")
      .map((part) => shrinkRepeatedTokens(normalizeText(part)))
      .filter(Boolean);

    const unique = [];
    parts.forEach((part) => {
      const key = createCourseKey(part);
      if (!unique.some((stored) => createCourseKey(stored) === key)) {
        unique.push(part);
      }
    });

    return shrinkRepeatedTokens(unique.join(" / "));
  }

  function shrinkRepeatedTokens(text) {
    const tokens = normalizeText(text).split(" ").filter(Boolean);
    if (tokens.length < 2) return tokens.join(" ");

    for (let size = 1; size <= Math.floor(tokens.length / 2); size += 1) {
      if (tokens.length % size !== 0) continue;
      const first = tokens.slice(0, size).join(" ");
      let matched = true;
      for (let index = size; index < tokens.length; index += size) {
        const current = tokens.slice(index, index + size).join(" ");
        if (createCourseKey(current) !== createCourseKey(first)) {
          matched = false;
          break;
        }
      }
      if (matched) return first;
    }

    return tokens.join(" ");
  }

  function getCourseGroup(courseName) {
    const source = normalizeText(courseName);
    const upper = source.toUpperCase();
    const compact = upper.replace(/[\s/_|,.\-()[\]{}]/g, "");

    if (compact.includes("UXUI")) return "UXUI";
    if (/\bAI\b/.test(upper) || source.includes("인공지능")) return "AI";
    if (compact.includes("BX")) return "BX";
    if (source.includes("영상")) return "영상";

    const ignored = new Set(["SOS", "클리닉", "교육", "과정", "실무", "기본", "취업", "프로젝트"]);
    const tokens = source
      .split(/[\s/_|,.\-()[\]{}]+/u)
      .map((token) => token.trim())
      .filter(Boolean);

    for (const token of tokens) {
      if (/^\d+기?$/.test(token)) continue;
      if (/^\d+$/.test(token)) continue;
      if (ignored.has(token)) continue;
      return token;
    }

    return "기타";
  }

  function isLikelyHeader(line) {
    const compact = normalizeText(line).replace(/\s/g, "");
    return compact.includes("교육과정") && (compact.includes("시작") || compact.includes("종료"));
  }

  function mergeMemo(previous, next) {
    if (!next) return previous || "";
    if (!previous) return next;
    if (previous.includes(next)) return previous;
    return `${previous} / ${next}`;
  }

  function normalizeText(value) {
    return String(value || "").normalize("NFKC").replace(/\s+/g, " ").trim();
  }

  function createCourseKey(value) {
    return normalizeText(value).toLowerCase().replace(/[\s/_|,.\-()[\]{}]/g, "");
  }

  function createOption(value, label) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    return option;
  }

  function toISODate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function parseISODate(isoDate) {
    const [year, month, day] = isoDate.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  function compareISODate(left, right) {
    return parseISODate(left).getTime() - parseISODate(right).getTime();
  }

  function formatDate(isoDate, options = {}) {
    if (!isoDate) return "-";
    const date = parseISODate(isoDate);
    if (options.compact) {
      return new Intl.DateTimeFormat("ko-KR", {
        month: "2-digit",
        day: "2-digit",
        weekday: "short",
      }).format(date);
    }
    return new Intl.DateTimeFormat("ko-KR", {
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
    }).format(date);
  }

  function formatDateTime(value) {
    if (!value) return "-";
    return new Intl.DateTimeFormat("ko-KR", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  }

  function setMessage(element, message, type) {
    element.textContent = message;
    element.classList.toggle("error", type === "error");
    element.classList.toggle("success", type === "success");
  }

  function createId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function debounce(fn, wait) {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  }
})();
