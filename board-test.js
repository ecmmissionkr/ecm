import { firebaseConfig } from "./firebase-config.js?v=19";

const SDK = "https://www.gstatic.com/firebasejs/13.5.1/";
const $ = id => document.getElementById(id);
const demo = !firebaseConfig.apiKey;
let me = null;        // { uid, name, admin }
let posts = [];
let writing = false;  // 글쓰기 화면이 열려 있는지
let api;              // { login, logout, add, remove }

const say = text => { $("status").textContent = text; };

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;   // 글 내용은 HTML로 해석하지 않음
  return node;
}

function render() {
  $("login").hidden = !!api?.user();
  $("logout").hidden = !api?.user();
  if (!me) writing = false;
  $("write").hidden = !writing;
  $("bar").hidden = $("list").hidden = writing;
  $("openWrite").hidden = !me;
  const list = $("list");
  list.replaceChildren(...posts.map(p => {
    const item = el("details", "board-item");
    const head = el("summary", "board-summary");
    head.append(
      el("span", "board-badge " + (p.category === "기도제목" ? "prayer" : "news"), p.category),
      el("span", "board-title", p.title),
      el("span", "board-date", p.date));
    const body = el("p", "board-body", p.body);
    body.style.whiteSpace = "pre-wrap";
    item.append(head, body, el("p", "board-body", "글쓴이: " + p.authorName));
    if (me && (me.admin || me.uid === p.authorUid)) {
      const del = el("button", "tab-btn", "삭제");
      del.type = "button";
      del.style.margin = "0 0 16px";
      del.onclick = async () => {
        if (!confirm("이 글을 삭제할까요?")) return;
        try { await api.remove(p.id); } catch (e) { say("삭제하지 못했습니다. (" + (e.code || e.message) + ")"); }
      };
      item.append(del);
    }
    return item;
  }));
  if (!posts.length) list.append(el("p", "", "아직 등록된 글이 없습니다."));
}

function demoApi() {
  let user = null, n = 0;
  return {
    user: () => user,
    login() { user = true; me = { uid: "demo", name: "관리자(연습)", admin: true }; say("연습 모드: 글은 새로고침하면 사라집니다."); render(); },
    logout() { user = me = null; say("연습 모드입니다. 로그인 버튼을 눌러 보세요."); render(); },
    async add(data) { posts.unshift({ ...data, id: String(++n), authorName: me.name, authorUid: me.uid, date: new Date().toLocaleDateString("ko-KR") }); render(); },
    async remove(id) { posts = posts.filter(p => p.id !== id); render(); }
  };
}

async function firebaseApi() {
  const [{ initializeApp }, A, F] = await Promise.all(
    ["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"].map(f => import(SDK + f)));
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app), db = F.getFirestore(app);

  F.onSnapshot(F.query(F.collection(db, "posts"), F.orderBy("createdAt", "desc"), F.limit(50)), snap => {
    posts = snap.docs.map(d => {
      const v = d.data({ serverTimestamps: "estimate" });
      return { ...v, id: d.id, date: v.createdAt.toDate().toLocaleDateString("ko-KR") };
    });
    render();
  }, e => say("글을 불러오지 못했습니다. (" + e.code + ")"));

  A.onAuthStateChanged(auth, async user => {
    me = null;
    if (!user) say("글을 쓰려면 로그인하세요.");
    else {
      try {
        const doc = await F.getDoc(F.doc(db, "approved", user.email.toLowerCase()));
        if (doc.exists()) { me = { uid: user.uid, name: doc.data().name, admin: doc.data().admin === true }; say(me.name + "님, 로그인되었습니다."); }
        else say(user.email + " 계정은 아직 승인되지 않았습니다. 관리자에게 알려 주세요.");
      } catch (e) { say("회원 확인에 실패했습니다. (" + e.code + ")"); }
    }
    render();
  });

  return {
    user: () => auth.currentUser,
    login: () => A.signInWithPopup(auth, new A.GoogleAuthProvider()).catch(e => say("로그인하지 못했습니다. (" + e.code + ")")),
    logout: () => A.signOut(auth),
    add: data => F.addDoc(F.collection(db, "posts"), { ...data, authorName: me.name, authorUid: me.uid, createdAt: F.serverTimestamp() }),
    remove: id => F.deleteDoc(F.doc(db, "posts", id))
  };
}

$("login").onclick = () => api.login();
$("logout").onclick = () => api.logout();
$("openWrite").onclick = () => { writing = true; say(""); render(); $("write").elements.title.focus(); };
$("cancelWrite").onclick = () => { $("write").reset(); writing = false; render(); };
$("write").onsubmit = async e => {
  e.preventDefault();
  const form = e.target, button = form.querySelector("[type=submit]");
  const data = { category: form.category.value, title: form.elements.title.value.trim(), body: form.body.value.trim() };
  if (!data.title || !data.body) return say("제목과 내용을 입력하세요.");
  button.disabled = true;
  try { await api.add(data); form.reset(); writing = false; render(); say("글을 올렸습니다."); }
  catch (err) { say("글을 올리지 못했습니다. (" + (err.code || err.message) + ")"); }
  button.disabled = false;
};

(async () => {
  if (/KAKAOTALK/i.test(navigator.userAgent)) $("kakao").hidden = false;
  try {
    api = demo ? demoApi() : await firebaseApi();
    if (demo) say("연습 모드입니다. 로그인 버튼을 눌러 보세요.");
    render();
  } catch (e) { say("게시판을 시작하지 못했습니다. (" + e.message + ")"); }
})();
