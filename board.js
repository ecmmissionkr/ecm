const DEFAULT_POSTS = [
  [
    "소식",
    "루사카 교회, 1헥타르 부지 계약",
    "2026년 11월",
    "잠비아 루사카의 예배 모임이 교회로 등록했고, 루사카 근교에 1헥타르 부지를 계약했습니다."
  ],
  [
    "소식",
    "하만스크랄 교회당 증축 감사예배",
    "2026년 7월",
    "하만스크랄 교회당을 6m 넓히고 7월에 증축 감사예배를 드렸습니다."
  ],
  [
    "소식",
    "하만스크랄 어린이 성경캠프",
    "2026년 7월",
    "200여 명의 어린이와 함께 ‘Jesus, The Living Water’를 주제로 복음을 나누었습니다."
  ],
  [
    "기도제목",
    "타보음베키 빌리지의 예배 처소",
    "2026년 12월",
    "예배 처소와 교회 개척 부지를 주시도록 기도해 주세요."
  ],
  [
    "기도제목",
    "보첼로 클리닉",
    "2026년 12월",
    "보첼로 클리닉의 필요가 채워지도록 기도해 주세요."
  ],
  [
    "기도제목",
    "하만스크랄 유치원",
    "2026년 12월",
    "유치원이 좋은 어린이 선교의 장이 되도록 기도해 주세요."
  ]
];

let posts = DEFAULT_POSTS;
let tab = "전체";

function parseCSV(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function badgeClass(cat) {
  return cat === "기도제목" ? "board-badge prayer" : "board-badge news";
}

function renderRecent(box) {
  box.replaceChildren(...posts.slice(0, 3).map(([cat, title, date]) => {
    const a = document.createElement("a");
    a.className = "recent-item";
    a.href = "news.html";

    const meta = document.createElement("div");
    meta.className = "recent-meta";

    const badge = document.createElement("span");
    badge.className = badgeClass(cat);
    badge.textContent = cat;

    const dateSpan = document.createElement("span");
    dateSpan.textContent = date;

    meta.append(badge, dateSpan);

    const titleSpan = document.createElement("span");
    titleSpan.className = "recent-title";
    titleSpan.textContent = title;

    a.append(meta, titleSpan);
    return a;
  }));
}

function render() {
  const list = document.getElementById("list");
  if (!list) return;
  list.replaceChildren();

  const filtered = posts.filter(p => tab === "전체" || p[0] === tab);
  filtered.forEach(([cat, title, date, body]) => {
    const item = document.createElement("details");
    item.className = "board-item";

    const head = document.createElement("summary");
    head.className = "board-summary";

    const badge = document.createElement("span");
    badge.className = badgeClass(cat);
    badge.textContent = cat;

    const titleEl = document.createElement("span");
    titleEl.className = "board-title";
    titleEl.textContent = title;

    const dateEl = document.createElement("span");
    dateEl.className = "board-date";
    dateEl.textContent = date;

    head.append(badge, titleEl, dateEl);

    const bodyEl = document.createElement("p");
    bodyEl.className = "board-body";
    bodyEl.textContent = body;

    item.append(head, bodyEl);
    list.append(item);
  });

  if (!list.children.length) {
    const empty = document.createElement("p");
    empty.style.padding = "20px 4px";
    empty.textContent = "아직 등록된 글이 없습니다.";
    list.append(empty);
  }

  document.querySelectorAll("[data-tab]").forEach(btn => {
    const on = btn.dataset.tab === tab;
    btn.setAttribute("aria-pressed", on);
    btn.classList.toggle("is-active", on);
  });
}

document.querySelectorAll("[data-tab]").forEach(btn => {
  btn.addEventListener("click", () => {
    tab = btn.dataset.tab;
    render();
  });
});

render();

if (typeof SHEET_CSV_URL !== "undefined" && SHEET_CSV_URL) {
  fetch(SHEET_CSV_URL)
    .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(t => {
      // 첫 줄은 제목 줄. 시트 아래쪽에 추가한 글이 위에 보입니다.
      posts = parseCSV(t).slice(1).filter(r => r[1]).reverse();
      render();
      const recent = document.getElementById("recent");
      if (recent && posts.length) renderRecent(recent);
    })
    .catch(e => console.warn("게시판 시트를 불러오지 못했습니다.", e));
}
