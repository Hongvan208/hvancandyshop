// ===== FIREBASE (v9 modular) =====
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-app.js";
import {
  getFirestore, collection, addDoc, getDocs, getDoc, setDoc,
  updateDoc, deleteDoc, doc, query, where
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-firestore.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, updateProfile
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-auth.js";

// ===== CONFIG =====
const firebaseConfig = {
  apiKey: "AIzaSyAzd2XfZJTx2ZOoam3D6vsEFcPr9dov4lo",
  authDomain: "demo2hongvan.firebaseapp.com",
  projectId: "demo2hongvan",
  storageBucket: "demo2hongvan.appspot.com",
  messagingSenderId: "123806083304",
  appId: "1:123806083304:web:0898996c0f4e063c19103e"
};

// Init
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

// ===== CONSTANTS =====
const ADMIN_EMAILS = new Set(["admin@gmail.com", "shophvan118@gmail.com"]);

// ===== GLOBAL STATE =====
let products = [];
let cart = [];
let currentDetailIndex = null;

// ===== UTIL =====
const $ = (sel) => document.querySelector(sel);

function formatVND(n) {
  const num = Number(n || 0);
  return num.toLocaleString() + "₫";
}

// ===== NAVIGATION =====
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(page => {
    page.classList.toggle('active', page.id === pageId);
    page.classList.toggle('hidden', page.id !== pageId);
  });
  if (pageId === 'orders') renderOrders();
}
window.showPage = showPage;

// ===== AUTH =====
function openLogin() {
  $('#authModal').classList.remove('hidden');
  $('#loginForm').classList.remove('hidden');
  $('#registerForm').classList.add('hidden');
}
window.openLogin = openLogin;

$("#closeAuth")?.addEventListener("click", () => {
  $("#authModal").classList.add("hidden");
});
$("#showRegister")?.addEventListener("click", () => {
  $("#loginForm").classList.add("hidden");
  $("#registerForm").classList.remove("hidden");
});
$("#showLogin")?.addEventListener("click", () => {
  $("#registerForm").classList.add("hidden");
  $("#loginForm").classList.remove("hidden");
});

// ===== AUTH HELPERS =====
async function upsertUserProfileInFirestore(user, roleHint = "user") {
  if (!user) return;
  const role = ADMIN_EMAILS.has((user.email || "").toLowerCase()) ? "admin" : roleHint;
  const userDoc = doc(db, "users", user.uid);
  const snapshot = await getDoc(userDoc);

  const payload = {
    uid: user.uid,
    email: user.email || "",
    username: user.displayName || user.email || "User",
    role: role,
    updatedAt: new Date().toISOString()
  };

  if (snapshot.exists()) {
    await updateDoc(userDoc, payload);
  } else {
    payload.createdAt = new Date().toISOString();
    await setDoc(userDoc, payload);
  }
  return role;
}

async function getUserRole(user) {
  if (!user) return "guest";
  if (ADMIN_EMAILS.has((user.email || "").toLowerCase())) return "admin";
  const userDoc = await getDoc(doc(db, "users", user.uid));
  if (userDoc.exists()) return userDoc.data().role || "user";
  return "user";
}

// ===== AUTH: REGISTER / LOGIN =====
const registerForm = $("#registerForm form");
if (registerForm) {
  registerForm.onsubmit = async (e) => {
    e.preventDefault();
    const username = $("#newUsername").value.trim();
    const email = $("#newEmail").value.trim();
    const password = $("#newPassword").value.trim();
    const confirm = $("#confirmPassword").value.trim();
    if (!username || !email || !password || !confirm)
      return alert("Vui lòng điền đầy đủ thông tin!");
    if (password !== confirm)
      return alert("Mật khẩu xác nhận không khớp!");

    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: username });
      await upsertUserProfileInFirestore(cred.user, "user");
      alert("Đăng ký thành công!");
      $("#showLogin").click();
    } catch (err) {
      alert("Lỗi đăng ký: " + err.message);
    }
  };
}

const loginForm = $("#loginForm form");
if (loginForm) {
  loginForm.onsubmit = async (e) => {
    e.preventDefault();
    const email = $("#username").value.trim();
    const password = $("#password").value.trim();
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      await upsertUserProfileInFirestore(cred.user);
      $("#authModal").classList.add("hidden");
    } catch (err) {
      alert("Đăng nhập thất bại: " + err.message);
    }
  };
}

async function loginWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    await upsertUserProfileInFirestore(result.user);
    $("#authModal").classList.add("hidden");
  } catch (e) {
    alert("Đăng nhập Google thất bại!");
  }
}
window.loginWithGoogle = loginWithGoogle;

async function logoutUser() {
  await signOut(auth);
}
window.logoutUser = logoutUser;

async function updateNavbarForUser(user) {
  const loginBtn = $("#login-btn");
  const adminSection = $("#admin");
  if (!loginBtn) return;
  if (user) {
    const role = await getUserRole(user);
    loginBtn.innerHTML = `${user.displayName || user.email} | Đăng xuất`;
    loginBtn.onclick = logoutUser;
    if (adminSection) adminSection.style.display = role === "admin" ? "block" : "none";
  } else {
    loginBtn.innerHTML = "Đăng nhập/Đăng ký";
    loginBtn.onclick = openLogin;
    if (adminSection) adminSection.style.display = "none";
  }
}

onAuthStateChanged(auth, async (user) => {
  await updateNavbarForUser(user);
});

// ===== PRODUCTS =====
async function fetchProducts() {
  products = [];
  const snap = await getDocs(collection(db, "products"));
  snap.forEach(docSnap => products.push({ id: docSnap.id, ...docSnap.data() }));
  renderProducts();
  renderAdminProducts();
}

function renderProducts() {
  const container = $("#product-list");
  if (!container) return;
  container.innerHTML = "";
  products.forEach((p, index) => {
    const div = document.createElement("div");
    div.className = "product-item";
    div.innerHTML = `
      <img src="${p.image}" alt="${p.name}">
      <h3>${p.name}</h3>
      <p>${p.description}</p>
      <p><b>${formatVND(p.price)}</b></p>
      <p>Số lượng còn: ${p.quantity ?? 0}</p>
      <button onclick="viewDetail(${index})">Xem chi tiết</button>
      <button onclick="addToCart(${index})" ${p.quantity <= 0 ? "disabled" : ""}>Thêm vào giỏ</button>
    `;
    container.appendChild(div);
  });
}

// ===== DETAIL POPUP =====
function viewDetail(index) {
  currentDetailIndex = index;
  const p = products[index];
  if (!p) return;
  $("#detailName").innerText = p.name;
  $("#detailImage").src = p.image;
  $("#detailDesc").innerText = p.description;
  $("#detailPrice").innerText = formatVND(p.price);
  $("#detailStock").innerText = `Số lượng còn: ${p.quantity ?? 0}`;
  $("#detailCreatedAt").innerText = p.createdAt ? "Ngày thêm: " + new Date(p.createdAt).toLocaleDateString() : "";
  $("#productDetailModal").classList.remove("hidden");
}
window.viewDetail = viewDetail;

$("#closeProductDetail")?.addEventListener("click", () => {
  $("#productDetailModal").classList.add("hidden");
});

let detailAddBtn = document.getElementById("detailAddToCart");
if (!detailAddBtn) {
  detailAddBtn = document.createElement("button");
  detailAddBtn.id = "detailAddToCart";
  detailAddBtn.textContent = "Thêm vào giỏ";
  document.querySelector("#productDetailModal .popup-content")?.appendChild(detailAddBtn);
}
detailAddBtn.onclick = () => {
  if (currentDetailIndex !== null) addToCart(currentDetailIndex);
  $("#productDetailModal").classList.add("hidden");
};

// ===== CART =====
function addToCart(index) {
  const p = products[index];
  if (!p || (p.quantity ?? 0) <= 0) return alert("Sản phẩm hết hàng!");
  const existing = cart.find(item => item.product.id === p.id);
  if (existing) existing.quantity += 1;
  else cart.push({ product: p, quantity: 1 });
  alert("Đã thêm sản phẩm vào giỏ");
  updateCart();
}
window.addToCart = addToCart;

function updateCart() {
  const list = $("#cart-list");
  if (!list) return;
  list.innerHTML = "";
  let total = 0;
  cart.forEach((item, i) => {
    total += item.product.price * item.quantity;
    list.innerHTML += `
      <div class="cart-item-card">
        <div class="cart-item-left">
          <img src="${item.product.image}" alt="${item.product.name}" class="product-image">
          <div class="product-info">
            <h4>${item.product.name}</h4>
            <p>${formatVND(item.product.price)}</p>
          </div>
        </div>
        <div class="cart-item-right">
          <div class="quantity-control">
            <button onclick="decreaseQuantity(${i})">-</button>
            <span>${item.quantity}</span>
            <button onclick="increaseQuantity(${i})">+</button>
          </div>
          <button onclick="removeCart(${i})">Xóa</button>
        </div>
      </div>
    `;
  });
  $("#total").innerText = `Tổng tiền: ${formatVND(total)}`;
}
window.updateCart = updateCart;

function increaseQuantity(i) {
  if (!cart[i]) return;
  if (cart[i].quantity >= cart[i].product.quantity)
    return alert("Không đủ hàng!");
  cart[i].quantity++;
  updateCart();
}
window.increaseQuantity = increaseQuantity;

function decreaseQuantity(i) {
  if (!cart[i]) return;
  if (cart[i].quantity > 1) cart[i].quantity--;
  else cart.splice(i, 1);
  updateCart();
}
window.decreaseQuantity = decreaseQuantity;

function removeCart(i) {
  cart.splice(i, 1);
  updateCart();
}
window.removeCart = removeCart;

// ===== CHECKOUT =====
async function checkout() {
  if (!cart.length) return alert("Giỏ hàng trống!");
  const address = $("#address").value.trim();
  if (!address) return alert("Vui lòng nhập địa chỉ!");

  const user = auth.currentUser;
  const total = cart.reduce((s, i) => s + i.product.price * i.quantity, 0);
  const order = {
    username: user ? (user.displayName || user.email) : "khách",
    userUid: user ? user.uid : null,
    date: new Date().toISOString(),
    items: cart.map(i => ({ productId: i.product.id, name: i.product.name, quantity: i.quantity, price: i.product.price })),
    total,
    status: "Đang xử lý",
    address
  };

  await addDoc(collection(db, "orders"), order);

  // trừ tồn kho
  for (let i of cart) {
    const ref = doc(db, "products", i.product.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const currentQty = snap.data().quantity || 0;
      await updateDoc(ref, { quantity: Math.max(0, currentQty - i.quantity) });
    }
  }

  alert("Đặt hàng thành công!");
  cart = [];
  updateCart();
  $("#address").value = "";
  fetchProducts();
}
window.checkout = checkout;

// ===== ORDERS =====
async function renderOrders() {
  const list = $("#order-list");
  list.innerHTML = "";
  const user = auth.currentUser;
  const role = await getUserRole(user);
  let qRef;
  if (role === "admin") qRef = collection(db, "orders");
  else if (user) qRef = query(collection(db, "orders"), where("userUid", "==", user.uid));
  else return list.innerHTML = "<p>Vui lòng đăng nhập để xem đơn hàng!</p>";

  const snap = await getDocs(qRef);
  if (snap.empty) return list.innerHTML = "<p>Không có đơn hàng.</p>";

  snap.forEach(docSnap => {
    const o = { id: docSnap.id, ...docSnap.data() };
    const div = document.createElement("div");
    div.className = "order-card";
    div.innerHTML = `
      <strong>Khách hàng:</strong> ${o.username}<br>
      <strong>Ngày đặt:</strong> ${new Date(o.date).toLocaleString()}<br>
      <strong>Sản phẩm:</strong><ul>${o.items.map(i => `<li>${i.name} x${i.quantity}</li>`).join("")}</ul>
      <strong>Tổng tiền:</strong> ${formatVND(o.total)}<br>
      <strong>Trạng thái:</strong> ${
        role === "admin" ?
        `<select onchange="updateOrderStatus('${o.id}', this.value)">
          <option ${o.status==="Đang xử lý"?"selected":""}>Đang xử lý</option>
          <option ${o.status==="Đang giao"?"selected":""}>Đang giao</option>
          <option ${o.status==="Đã giao"?"selected":""}>Đã giao</option>
        </select>` : o.status
      }
      ${role === "admin" ? `<br><button onclick="deleteOrder('${o.id}')">Hủy đơn hàng</button>`:""}
    `;
    list.appendChild(div);
  });
}
window.renderOrders = renderOrders;

async function updateOrderStatus(id, st) {
  await updateDoc(doc(db, "orders", id), { status: st });
  renderOrders();
}
window.updateOrderStatus = updateOrderStatus;

async function deleteOrder(id) {
  if (!confirm("Bạn chắc chắn muốn hủy đơn này?")) return;
  await deleteDoc(doc(db, "orders", id));
  renderOrders();
}
window.deleteOrder = deleteOrder;

// ===== ADMIN PRODUCTS =====
async function addProduct(e) {
  e.preventDefault();
  const role = await getUserRole(auth.currentUser);
  if (role!=="admin") return alert("Không có quyền!");
  const name=$("#admin-name").value.trim();
  const desc=$("#admin-desc").value.trim();
  const price=Number($("#admin-price").value.trim());
  const qty=Number($("#admin-quantity").value.trim());
  const image=$("#admin-image").value.trim();
  if (!name||!desc||isNaN(price)||isNaN(qty)||!image) return alert("Thông tin không hợp lệ");
  await addDoc(collection(db,"products"),{name,description:desc,price,image,quantity:qty,createdAt:new Date().toISOString()});
  alert("Đã thêm sản phẩm");
  e.target.reset();
  fetchProducts();
}
window.addProduct = addProduct;

async function renderAdminProducts() {
  const list=$("#admin-product-list");
  list.innerHTML="";
  products.forEach(p=>{
    const div=document.createElement("div");
    div.className="admin-product-item";
    div.innerHTML=`
      <img src="${p.image}" style="max-width:100px"><br>
      <strong>${p.name}</strong><br>
      <em>${p.description}</em><br>
      <span>${formatVND(p.price)}</span><br>
      <p>Số lượng: ${p.quantity??0}</p>
      <button onclick="changeQuantity('${p.id}',1)">➕ Tăng</button>
      <button onclick="changeQuantity('${p.id}',-1)">➖ Giảm</button>
      <button onclick="deleteProduct('${p.id}')">Xóa sản phẩm</button>
    `;
    list.appendChild(div);
  });
}
window.renderAdminProducts=renderAdminProducts;

async function changeQuantity(id,delta){
  const ref=doc(db,"products",id);
  const snap=await getDoc(ref);
  if (!snap.exists()) return;
  const newQty=Math.max(0,(snap.data().quantity||0)+delta);
  await updateDoc(ref,{quantity:newQty});
  fetchProducts();
}
window.changeQuantity=changeQuantity;

async function deleteProduct(id){
  if(!confirm("Xóa sản phẩm này?")) return;
  await deleteDoc(doc(db,"products",id));
  fetchProducts();
}
window.deleteProduct=deleteProduct;

// ===== INIT =====
window.onload=()=>{
  fetchProducts();
  updateNavbarForUser(auth.currentUser);
};
