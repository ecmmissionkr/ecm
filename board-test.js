import { firebaseConfig } from "./firebase-config.js?v=19";

const SDK = "https://www.gstatic.com/firebasejs/13.5.1/";
const $ = id => document.getElementById(id);
const demo = !firebaseConfig.apiKey;
let me = null;        // { uid, name, admin, write }
let posts = [];
let writing = false;  // 글쓰기 화면이 열려 있는지
let api;              // { login, logout, add, remove, email... }
let emailing = false; // 이메일 로그인 칸이 열려 있는지
let notice = "";      // 로그아웃된 뒤에 보여 줄 안내

const say = text => { $("status").textContent = text; };

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;   // 글 내용은 HTML로 해석하지 않음
  return node;
}

// 사진은 브라우저에서 줄여 JPEG로 만든 뒤 저장 (원본의 위치 정보 등은 남지 않음)
const MAX_PHOTO = 600000;
async function shrink(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  for (const [side, quality] of [[1280, .82], [1280, .65], [960, .65], [640, .6]]) {
    const scale = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const g = canvas.getContext("2d");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", quality);
    if (data.length <= MAX_PHOTO) return data;
  }
  throw new Error("사진이 너무 큽니다");
}

const photos = new Map();   // 글을 펼칠 때 한 번만 불러옴
async function showPhoto(item, p) {
  if (item.querySelector(".post-photo")) return;
  const img = el("img", "post-photo");
  img.alt = p.title + " 사진";
  item.querySelector("summary").after(img);
  try {
    if (!photos.has(p.id)) photos.set(p.id, await api.photo(p.id));
    img.src = photos.get(p.id);
  } catch (e) { img.remove(); say("사진을 불러오지 못했습니다. (" + (e.code || e.message) + ")"); }
}

const drafts = new Map();   // 화면이 다시 그려져도 쓰던 댓글을 지키기 위해
async function showSocial(box, p) {
  let data;
  try { data = await api.social(p.id); }
  catch (e) { box.replaceChildren(el("p", "", "댓글을 불러오지 못했습니다. (" + (e.code || e.message) + ")")); return; }
  const liked = !!me && data.likes.includes(me.uid);
  // 누른 버튼을 잠그고 처리한 뒤 이 글의 댓글·좋아요만 다시 불러옴
  const act = async (button, work, failText) => {
    button.disabled = true;
    try { await work(); await showSocial(box, p); }
    catch (e) { say(failText + " (" + (e.code || e.message) + ")"); button.disabled = false; }
  };
  const like = el("button", "tab-btn" + (liked ? " liked" : ""), (liked ? "♥" : "♡") + " 좋아요 " + data.likes.length);
  like.type = "button";
  like.setAttribute("aria-pressed", liked);
  like.onclick = () => me ? act(like, () => api.like(p.id, !liked), "좋아요를 처리하지 못했습니다.")
                          : say("좋아요는 로그인한 회원만 누를 수 있습니다.");
  const nodes = [like, el("p", "comment-count", "댓글 " + data.comments.length)];
  for (const c of data.comments) {
    const row = el("div", "comment");
    row.append(el("b", "", c.authorName), el("span", "comment-date", c.date), el("p", "", c.body));
    if (me && (me.admin || me.uid === c.authorUid || me.uid === p.authorUid)) {
      const del = el("button", "tab-btn", "댓글 삭제");
      del.type = "button";
      del.onclick = () => { if (confirm("이 댓글을 삭제할까요?")) act(del, () => api.uncomment(p.id, c.id), "삭제하지 못했습니다."); };
      row.append(del);
    }
    nodes.push(row);
  }
  if (me) {
    const form = el("form", "comment-form");
    const input = el("textarea");
    input.rows = 2; input.maxLength = 1000; input.required = true;
    input.placeholder = "댓글 (연락처 등 개인정보는 쓰지 마세요)";
    input.setAttribute("aria-label", "댓글 내용");
    input.value = drafts.get(p.id) || "";
    input.oninput = () => drafts.set(p.id, input.value);
    const send = el("button", "btn btn-outline", "댓글 달기");
    form.append(input, send);
    form.onsubmit = e => {
      e.preventDefault();
      const text = input.value.trim();
      if (text) act(send, async () => { await api.comment(p.id, text); drafts.delete(p.id); }, "댓글을 올리지 못했습니다.");
    };
    nodes.push(form);
  } else nodes.push(el("p", "comment-date", "댓글은 로그인한 회원만 쓸 수 있습니다."));
  box.replaceChildren(...nodes);
}

function render() {
  $("login").hidden = !!api?.user();
  $("logout").hidden = !api?.user();
  if (!me?.write) writing = false;
  if (me) emailing = false;
  $("openEmail").hidden = demo || !!api?.user();
  $("emailForm").hidden = !emailing || !!api?.user();
  $("write").hidden = !writing;
  $("bar").hidden = $("list").hidden = writing;
  $("openWrite").hidden = !me?.write;
  const list = $("list");
  const opened = new Set([...list.querySelectorAll("details[open]")].map(d => d.dataset.id));
  list.replaceChildren(...posts.map(p => {
    const item = el("details", "board-item");
    const head = el("summary", "board-summary");
    item.dataset.id = p.id;
    const social = el("div", "social");
    item.ontoggle = () => {
      if (!item.open) return;
      if (p.hasImage) showPhoto(item, p);
      showSocial(social, p);
    };
    head.append(
      el("span", "board-badge " + (p.category === "기도제목" ? "prayer" : "news"), p.category),
      el("span", "board-title", p.title + (p.hasImage ? " 📷" : "")),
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
        try { await api.remove(p); } catch (e) { say("삭제하지 못했습니다. (" + (e.code || e.message) + ")"); }
      };
      item.append(del);
    }
    item.append(social);
    item.open = opened.has(p.id);
    return item;
  }));
  if (!posts.length) list.append(el("p", "", "아직 등록된 글이 없습니다."));
}

function demoApi() {
  let user = null, n = 0;
  const store = new Map(), talk = new Map();
  const of = id => talk.get(id) || talk.set(id, { comments: [], likes: [] }).get(id);
  return {
    user: () => user,
    login() { user = true; me = { uid: "demo", name: "관리자(연습)", admin: true, write: true }; say("연습 모드: 글은 새로고침하면 사라집니다."); render(); },
    logout() { user = me = null; say("연습 모드입니다. 로그인 버튼을 눌러 보세요."); render(); },
    async add(data, photo) { const id = String(++n); if (photo) store.set(id, photo); posts.unshift({ ...data, hasImage: !!photo, id, authorName: me.name, authorUid: me.uid, date: new Date().toLocaleDateString("ko-KR") }); render(); },
    async photo(id) { return store.get(id); },
    async social(id) { return of(id); },
    async like(id, on) { of(id).likes = on ? [me.uid] : []; },
    async comment(id, body) { of(id).comments.push({ id: String(++n), body, authorName: me.name, authorUid: me.uid, date: new Date().toLocaleDateString("ko-KR") }); },
    async uncomment(id, cid) { of(id).comments = of(id).comments.filter(c => c.id !== cid); },
    async remove(p) { store.delete(p.id); posts = posts.filter(x => x.id !== p.id); render(); }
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
    if (!user) { say(notice || "글을 쓰려면 로그인하세요."); notice = ""; }
    else if (!user.emailVerified) say("이메일 확인이 필요합니다.");
    else {
      try {
        const doc = await F.getDoc(F.doc(db, "approved", user.email.toLowerCase()));
        if (doc.exists()) { const admin = doc.data().admin === true;
          me = { uid: user.uid, name: doc.data().name, admin, write: admin || doc.data().write !== false };
          say(me.name + "님, 로그인되었습니다." + (me.write ? "" : " (댓글·좋아요 가능)")); }
        else say(user.email + " 계정은 아직 승인되지 않았습니다. 관리자에게 알려 주세요.");
      } catch (e) { say("회원 확인에 실패했습니다. (" + e.code + ")"); }
    }
    render();
  });

  auth.languageCode = "ko";   // 확인·재설정 메일을 한국어로
  const ERRORS = {
    "auth/invalid-credential": "이메일이나 비밀번호가 맞지 않습니다.",
    "auth/email-already-in-use": "이미 가입된 이메일입니다. 로그인하거나 '비밀번호 재설정'을 눌러 주세요.",
    "auth/weak-password": "비밀번호는 6자 이상이어야 합니다.",
    "auth/password-does-not-meet-requirements": "비밀번호를 더 길고 복잡하게 만들어 주세요.",
    "auth/invalid-email": "이메일 주소를 확인해 주세요.",
    "auth/too-many-requests": "시도가 많았습니다. 잠시 뒤에 다시 해 주세요.",
    "auth/operation-not-allowed": "이메일 로그인이 아직 켜져 있지 않습니다."
  };
  const fail = e => say(ERRORS[e.code] || "처리하지 못했습니다. (" + e.code + ")");
  // 메일 주인만 글을 쓸 수 있도록, 확인 전에는 로그아웃 상태로 둠
  async function askToVerify(user) {
    try {
      await A.sendEmailVerification(user);
      notice = user.email + "로 확인 메일을 보냈습니다. 메일의 링크를 누른 뒤 다시 로그인하세요. 안 보이면 스팸함도 확인하세요.";
    } catch (e) {
      notice = "확인 메일을 보내지 못했습니다. 앞서 받은 메일의 링크를 누르거나 잠시 뒤 다시 해 주세요.";
    }
    await A.signOut(auth);
  }

  return {
    user: () => auth.currentUser,
    async emailSignup(email, password) {
      try { await askToVerify((await A.createUserWithEmailAndPassword(auth, email, password)).user); }
      catch (e) { fail(e); }
    },
    async emailLogin(email, password) {
      try {
        const { user } = await A.signInWithEmailAndPassword(auth, email, password);
        if (!user.emailVerified) await askToVerify(user);
      } catch (e) { fail(e); }
    },
    async reset(email) {
      try { await A.sendPasswordResetEmail(auth, email); say("가입된 주소라면 재설정 메일이 갑니다. 스팸함도 확인하세요."); }
      catch (e) { fail(e); }
    },
    login: () => A.signInWithPopup(auth, new A.GoogleAuthProvider()).catch(e => say("로그인하지 못했습니다. (" + e.code + ")")),
    logout: () => A.signOut(auth),
    add(data, photo) {
      const batch = F.writeBatch(db), ref = F.doc(F.collection(db, "posts"));
      batch.set(ref, { ...data, hasImage: !!photo, authorName: me.name, authorUid: me.uid, createdAt: F.serverTimestamp() });
      if (photo) batch.set(F.doc(db, "images", ref.id), { data: photo, authorUid: me.uid });
      return batch.commit();
    },
    async photo(id) {
      const snap = await F.getDoc(F.doc(db, "images", id));
      if (!snap.exists()) throw new Error("사진 없음");
      return snap.data().data;
    },
    async social(id) {
      const [c, l] = await Promise.all([
        F.getDocs(F.query(F.collection(db, "posts", id, "comments"), F.orderBy("createdAt"))),
        F.getDocs(F.collection(db, "posts", id, "likes"))]);
      return {
        comments: c.docs.map(d => { const v = d.data(); return { ...v, id: d.id, date: v.createdAt.toDate().toLocaleDateString("ko-KR") }; }),
        likes: l.docs.map(d => d.id)
      };
    },
    like(id, on) {
      const ref = F.doc(db, "posts", id, "likes", me.uid);
      return on ? F.setDoc(ref, { createdAt: F.serverTimestamp() }) : F.deleteDoc(ref);
    },
    comment: (id, body) => F.addDoc(F.collection(db, "posts", id, "comments"),
      { body, authorName: me.name, authorUid: me.uid, createdAt: F.serverTimestamp() }),
    uncomment: (id, cid) => F.deleteDoc(F.doc(db, "posts", id, "comments", cid)),
    async remove(p) {
      const batch = F.writeBatch(db);
      // 달린 댓글과 좋아요도 함께 삭제
      for (const name of ["comments", "likes"])
        (await F.getDocs(F.collection(db, "posts", p.id, name))).forEach(d => batch.delete(d.ref));
      batch.delete(F.doc(db, "posts", p.id));
      if (p.hasImage) batch.delete(F.doc(db, "images", p.id));
      return batch.commit();
    }
  };
}

$("login").onclick = () => api.login();
$("logout").onclick = () => api.logout();
async function emailAction(kind) {
  const form = $("emailForm"), email = form.elements.email.value.trim(), password = form.elements.password.value;
  if (!form.elements.email.checkValidity() || !email) return say("이메일 주소를 입력하세요.");
  if (kind !== "reset" && password.length < 6) return say("비밀번호를 6자 이상 입력하세요.");
  const buttons = form.querySelectorAll("button");
  buttons.forEach(b => b.disabled = true);
  await api[kind](email, password);
  form.elements.password.value = "";
  buttons.forEach(b => b.disabled = false);
}
$("openEmail").onclick = () => { emailing = !emailing; render(); if (emailing) $("emailForm").elements.email.focus(); };
$("emailForm").onsubmit = e => { e.preventDefault(); emailAction("emailLogin"); };
$("signup").onclick = () => emailAction("emailSignup");
$("reset").onclick = () => emailAction("reset");
$("openWrite").onclick = () => { writing = true; say(""); render(); $("write").elements.title.focus(); };
$("cancelWrite").onclick = () => { $("write").reset(); writing = false; render(); };
$("write").onsubmit = async e => {
  e.preventDefault();
  const form = e.target, button = form.querySelector("[type=submit]");
  const data = { category: form.category.value, title: form.elements.title.value.trim(), body: form.body.value.trim() };
  if (!data.title || !data.body) return say("제목과 내용을 입력하세요.");
  button.disabled = true;
  try {
    const file = form.photo.files[0];
    let photo = null;
    if (file) {
      try { photo = await shrink(file); }
      catch { say("이 사진은 사용할 수 없습니다. JPG나 PNG 사진을 골라 주세요."); button.disabled = false; return; }
    }
    await api.add(data, photo); form.reset(); writing = false; render(); say("글을 올렸습니다."); }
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
