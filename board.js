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
let posts = DEFAULT_POSTS, tab = "전체";

function parseCSV(text) {
  const rows = []; let row = [], cell = "", quoted = false;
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

function el(tag, style, text) {
  const node = document.createElement(tag);
  node.style.cssText = style;
  if (text) node.textContent = text;
  return node;
}

function renderRecent(box) {
  box.replaceChildren(...posts.slice(0, 3).map(([cat, title, date]) => {
    const a = el("a", "display:flex;flex-direction:column;padding:14px 0;border-top:1px solid #c5d3ca;text-decoration:none");
    a.href = "news.html";
    a.append(el("span", "font-size:14px;color:#4a655c", cat + " · " + date), el("span", "font-weight:700", title));
    return a;
  }));
}

function render() {
  const list = document.getElementById("list");
  if (!list) return;
  list.replaceChildren();
  posts.filter(p => tab === "전체" || p[0] === tab).forEach(([cat, title, date, body]) => {
    const item = el("details", "border-bottom:1px solid #c5d3ca");
    const head = el("summary", "display:flex;flex-wrap:wrap;align-items:center;gap:4px 16px;padding:18px 4px;cursor:pointer");
    head.append(el("span", "flex:0 0 80px;font-size:15px;font-weight:700", cat),
      el("span", "flex:1 1 220px", title),
      el("span", "flex:0 0 120px;font-size:15px;color:#4a655c", date));
    item.append(head, el("p", "margin:0;padding:20px 24px;background:#fff;white-space:pre-line", body));
    list.append(item);
  });
  if (!list.children.length) list.append(el("p", "padding:18px 4px", "아직 등록된 글이 없습니다."));
  document.querySelectorAll("[data-tab]").forEach(b => {
    const on = b.dataset.tab === tab;
    b.setAttribute("aria-pressed", on);
    b.style.background = on ? "#14392f" : "#fff";
    b.style.color = on ? "#fff" : "#14392f";
  });
}

document.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
render();

if (SHEET_CSV_URL) {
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
