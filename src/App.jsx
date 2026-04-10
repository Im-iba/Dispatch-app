import { useState, useEffect, useRef, useCallback } from "react";
import { PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Home, Package, Grid, BarChart2, Plus, Pencil, Trash2, X, Check, ChevronDown, CalendarDays, MapPin, ArrowLeft, TrendingUp, Layers, BoxesIcon, Activity, Sun, Sunset, Moon } from "lucide-react";

// ─── BACKEND / DATA LAYER ───────────────────────────────────────────────────

const DB = {
  get: (key) => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; } },
  set: (key, val) => localStorage.setItem(key, JSON.stringify(val)),
};

const api = {
  // Products
  getProducts: () => DB.get("dp_products") || [],
  saveProduct: (product) => {
    const products = api.getProducts();
    if (product.id) {
      const idx = products.findIndex(p => p.id === product.id);
      if (idx >= 0) products[idx] = product;
    } else {
      products.push({ ...product, id: Date.now().toString() });
    }
    DB.set("dp_products", products);
    return products;
  },
  deleteProduct: (id) => {
    const products = api.getProducts().filter(p => p.id !== id);
    DB.set("dp_products", products);
    return products;
  },
  getCategories: () => {
    const cats = [...new Set(api.getProducts().map(p => p.category))].filter(Boolean);
    return cats.length ? cats : ["Electronics", "Clothing", "Food", "Tools", "Other"];
  },

  // Dispatches
  getDispatches: () => DB.get("dp_dispatches") || [],
  saveDispatch: (dispatch) => {
    const dispatches = api.getDispatches();
    if (dispatch.id) {
      const idx = dispatches.findIndex(d => d.id === dispatch.id);
      if (idx >= 0) dispatches[idx] = dispatch;
    } else {
      dispatches.push({ ...dispatch, id: Date.now().toString(), date: new Date().toISOString().split("T")[0] });
    }
    DB.set("dp_dispatches", dispatches);
    return dispatches;
  },
  deleteDispatch: (id) => {
    const dispatches = api.getDispatches().filter(d => d.id !== id);
    DB.set("dp_dispatches", dispatches);
    return dispatches;
  },

  // Summary
  getTodaySummary: () => {
    const today = new Date().toISOString().split("T")[0];
    const dispatches = api.getDispatches().filter(d => d.date === today);
    const totalItems = dispatches.reduce((sum, d) => sum + d.items.reduce((s, i) => s + i.quantity, 0), 0);
    const categoryBreakdown = {};
    dispatches.forEach(d => d.items.forEach(item => {
      const product = api.getProducts().find(p => p.id === item.productId);
      if (product) {
        categoryBreakdown[product.category] = (categoryBreakdown[product.category] || 0) + item.quantity;
      }
    }));
    return { totalDispatches: dispatches.length, totalItems, categoryBreakdown, date: today };
  },
};

// ─── SEED DATA (run once) ────────────────────────────────────────────────────
if (!DB.get("dp_seeded")) {
  const cats = ["Electronics", "Clothing", "Tools"];
  const names = [
    ["Phone", "Laptop", "Tablet"],
    ["T-Shirt", "Jeans", "Jacket"],
    ["Hammer", "Drill", "Wrench"],
  ];
  const products = [];
  cats.forEach((cat, ci) => names[ci].forEach(name => {
    products.push({ id: Date.now().toString() + Math.random(), category: cat, name });
  }));
  DB.set("dp_products", products);

  // Seed 14 days of dispatches
  const dispatches = [];
  for (let d = 13; d >= 0; d--) {
    const date = new Date(Date.now() - d * 86400000).toISOString().split("T")[0];
    const count = Math.floor(Math.random() * 3) + 1;
    for (let j = 0; j < count; j++) {
      const items = products.slice(0, Math.floor(Math.random() * 3) + 1).map(p => ({
        productId: p.id, quantity: Math.floor(Math.random() * 20) + 1
      }));
      dispatches.push({ id: Date.now().toString() + Math.random(), date, destination: "Warehouse " + (j + 1), items });
    }
  }
  DB.set("dp_dispatches", dispatches);
  DB.set("dp_seeded", true);
}

// ─── THEME & COLORS ─────────────────────────────────────────────────────────
const COLORS = ["#FF6B35", "#F7931E", "#FFD23F", "#06D6A0", "#118AB2", "#9B5DE5", "#F15BB5"];
const CAT_COLORS = { Electronics: "#118AB2", Clothing: "#F15BB5", Food: "#06D6A0", Tools: "#FF6B35", Other: "#9B5DE5" };
const getCatColor = (cat) => CAT_COLORS[cat] || COLORS[Object.keys(CAT_COLORS).length % COLORS.length];

// ─── SHARED COMPONENTS ───────────────────────────────────────────────────────
const Btn = ({ children, onClick, variant = "primary", small, disabled, style = {}, icon }) => {
  const base = {
    border: "none", borderRadius: 10, cursor: disabled ? "not-allowed" : "pointer",
    fontFamily: "inherit", fontWeight: 700, transition: "all .15s", opacity: disabled ? .5 : 1,
    padding: small ? "8px 16px" : "13px 24px", fontSize: small ? 13 : 15, display: "inline-flex",
    alignItems: "center", gap: 6, ...style
  };
  const variants = {
    primary: { background: "#FF6B35", color: "#fff", boxShadow: "0 4px 14px #FF6B3540" },
    secondary: { background: "#1e2230", color: "#a0a8c0", border: "1.5px solid #2a3045" },
    danger: { background: "#ff3b55", color: "#fff", boxShadow: "0 4px 14px #ff3b5540" },
    ghost: { background: "transparent", color: "#FF6B35", border: "1.5px solid #FF6B35" },
  };
  return <button style={{ ...base, ...variants[variant] }} onClick={onClick} disabled={disabled}>{icon && icon}{children}</button>;
};

const Input = ({ label, value, onChange, type = "text", placeholder, style = {} }) => (
  <div style={{ marginBottom: 16 }}>
    {label && <div style={{ fontSize: 12, fontWeight: 700, color: "#a0a8c0", marginBottom: 6, textTransform: "uppercase", letterSpacing: 1 }}>{label}</div>}
    <input
      type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      style={{
        width: "100%", padding: "12px 14px", background: "#1e2230", border: "1.5px solid #2a3045",
        borderRadius: 10, color: "#f0f4ff", fontSize: 15, fontFamily: "inherit", outline: "none",
        boxSizing: "border-box", ...style
      }}
      onFocus={e => e.target.style.borderColor = "#FF6B35"}
      onBlur={e => e.target.style.borderColor = "#2a3045"}
    />
  </div>
);

const Select = ({ label, value, onChange, options, placeholder }) => (
  <div style={{ marginBottom: 16 }}>
    {label && <div style={{ fontSize: 12, fontWeight: 700, color: "#a0a8c0", marginBottom: 6, textTransform: "uppercase", letterSpacing: 1 }}>{label}</div>}
    <select
      value={value} onChange={e => onChange(e.target.value)}
      style={{
        width: "100%", padding: "12px 14px", background: "#1e2230", border: "1.5px solid #2a3045",
        borderRadius: 10, color: value ? "#f0f4ff" : "#606880", fontSize: 15, fontFamily: "inherit",
        outline: "none", boxSizing: "border-box", cursor: "pointer",
      }}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map(o => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
    </select>
  </div>
);

const Card = ({ children, style = {}, onClick }) => (
  <div onClick={onClick} style={{
    background: "#151827", borderRadius: 16, padding: 20, border: "1.5px solid #2a3045",
    cursor: onClick ? "pointer" : "default", transition: "border-color .2s, transform .2s",
    ...style
  }}
    onMouseEnter={e => { if (onClick) { e.currentTarget.style.borderColor = "#FF6B35"; e.currentTarget.style.transform = "translateY(-2px)"; } }}
    onMouseLeave={e => { if (onClick) { e.currentTarget.style.borderColor = "#2a3045"; e.currentTarget.style.transform = "translateY(0)"; } }}
  >{children}</div>
);

const Modal = ({ title, children, onClose }) => (
  <div style={{ position: "fixed", inset: 0, background: "#000a", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
    <div style={{ background: "#111420", borderRadius: 20, padding: 28, width: "100%", maxWidth: 460, border: "1.5px solid #2a3045", maxHeight: "90vh", overflowY: "auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div style={{ fontSize: 18, fontWeight: 800, color: "#f0f4ff" }}>{title}</div>
        <button onClick={onClose} style={{ background: "none", border: "none", color: "#606880", cursor: "pointer", fontSize: 22, lineHeight: 1 }}>✕</button>
      </div>
      {children}
    </div>
  </div>
);

const Tag = ({ children, color }) => (
  <span style={{ background: color + "22", color, borderRadius: 6, padding: "3px 9px", fontSize: 11, fontWeight: 700, letterSpacing: .5 }}>{children}</span>
);

// ─── SCREENS ─────────────────────────────────────────────────────────────────

// DASHBOARD
function Dashboard({ navigate }) {
  const [summary, setSummary] = useState(null);
  const [recentDispatches, setRecentDispatches] = useState([]);

  useEffect(() => {
    setSummary(api.getTodaySummary());
    const all = api.getDispatches().sort((a, b) => b.date.localeCompare(a.date));
    setRecentDispatches(all.slice(0, 5));
  }, []);

  const StatFlash = ({ label, value, sub, color, onClick }) => (
    <Card style={{ flex: 1, minWidth: 140, cursor: "pointer" }} onClick={onClick}>
      <div style={{ fontSize: 11, fontWeight: 700, color: "#606880", textTransform: "uppercase", letterSpacing: 1 }}>{label}</div>
      <div style={{ fontSize: 38, fontWeight: 900, color: color || "#FF6B35", margin: "8px 0 4px", lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: 12, color: "#a0a8c0" }}>{sub}</div>
    </Card>
  );

  const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return { text: "Good Morning", Icon: Sun };
    if (h < 17) return { text: "Good Afternoon", Icon: Activity };
    return { text: "Good Evening", Icon: Moon };
  };
  const greeting = getGreeting();

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 24, fontWeight: 900, color: "#f0f4ff" }}>
          <greeting.Icon size={24} color="#FF6B35" />
          {greeting.text}
        </div>
        <div style={{ fontSize: 13, color: "#606880", marginTop: 4 }}>{new Date().toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</div>
      </div>

      {/* Flash Cards */}
      <div style={{ fontSize: 12, fontWeight: 700, color: "#606880", textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Today's Summary — tap to analyse</div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 28 }}>
        <StatFlash label="Dispatches" value={summary?.totalDispatches ?? 0} sub="entries today" color="#FF6B35" onClick={() => navigate("analysis")} />
        <StatFlash label="Items Out" value={summary?.totalItems ?? 0} sub="units dispatched" color="#06D6A0" onClick={() => navigate("analysis")} />
        <StatFlash label="Categories" value={Object.keys(summary?.categoryBreakdown || {}).length} sub="active today" color="#118AB2" onClick={() => navigate("analysis")} />
      </div>

      {/* Category Breakdown */}
      {summary && Object.keys(summary.categoryBreakdown).length > 0 && (
        <Card style={{ marginBottom: 28, cursor: "pointer" }} onClick={() => navigate("analysis")}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#a0a8c0", marginBottom: 14 }}>TODAY'S CATEGORIES</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {Object.entries(summary.categoryBreakdown).map(([cat, qty]) => {
              const max = Math.max(...Object.values(summary.categoryBreakdown));
              return (
                <div key={cat}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <span style={{ fontSize: 13, color: "#d0d8f0", fontWeight: 600 }}>{cat}</span>
                    <span style={{ fontSize: 13, color: getCatColor(cat), fontWeight: 700 }}>{qty} units</span>
                  </div>
                  <div style={{ height: 6, background: "#1e2230", borderRadius: 4 }}>
                    <div style={{ height: "100%", width: `${(qty / max) * 100}%`, background: getCatColor(cat), borderRadius: 4, transition: "width 1s" }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Quick Actions */}
      <div style={{ fontSize: 12, fontWeight: 700, color: "#606880", textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Quick Actions</div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 28 }}>
        <Btn onClick={() => navigate("dispatch")} style={{ flex: 1, justifyContent: "center" }} icon={<Package size={16} />}>
          New Dispatch
        </Btn>
        <Btn onClick={() => navigate("products")} variant="ghost" style={{ flex: 1, justifyContent: "center" }} icon={<Plus size={16} />}>
          Add Product
        </Btn>
      </div>

      {/* Recent Dispatches */}
      <div style={{ fontSize: 12, fontWeight: 700, color: "#606880", textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Recent Dispatches</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {recentDispatches.length === 0 && <div style={{ color: "#606880", fontSize: 14, textAlign: "center", padding: 20 }}>No dispatches yet</div>}
        {recentDispatches.map(d => {
          const products = api.getProducts();
          const total = d.items.reduce((s, i) => s + i.quantity, 0);
          return (
            <Card key={d.id} style={{ padding: "14px 18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#d0d8f0" }}>{d.destination || "—"}</div>
                  <div style={{ fontSize: 12, color: "#606880", marginTop: 3 }}>{d.items.length} product{d.items.length !== 1 ? "s" : ""} · {total} units</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 12, color: "#a0a8c0" }}>{d.date}</div>
                  <div style={{ marginTop: 4, display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "flex-end" }}>
                    {[...new Set(d.items.map(i => products.find(p => p.id === i.productId)?.category).filter(Boolean))].map(cat => (
                      <Tag key={cat} color={getCatColor(cat)}>{cat}</Tag>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// PRODUCTS SCREEN
function Products() {
  const [products, setProducts] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [form, setForm] = useState({ category: "", name: "" });
  const [newCat, setNewCat] = useState("");
  const [search, setSearch] = useState("");

  const load = () => setProducts(api.getProducts());
  useEffect(load, []);

  const categories = api.getCategories();

  const openAdd = () => { setEditProduct(null); setForm({ category: "", name: "" }); setNewCat(""); setShowModal(true); };
  const openEdit = (p) => { setEditProduct(p); setForm({ category: p.category, name: p.name }); setNewCat(""); setShowModal(true); };
  const save = () => {
    const cat = form.category === "__new__" ? newCat.trim() : form.category;
    if (!cat || !form.name.trim()) return;
    api.saveProduct({ ...(editProduct || {}), category: cat, name: form.name.trim() });
    load(); setShowModal(false);
  };
  const del = (id) => { if (confirm("Delete this product?")) { api.deleteProduct(id); load(); } };

  const grouped = {};
  products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || p.category.toLowerCase().includes(search.toLowerCase()))
    .forEach(p => { if (!grouped[p.category]) grouped[p.category] = []; grouped[p.category].push(p); });

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div style={{ fontSize: 22, fontWeight: 900, color: "#f0f4ff" }}>Products</div>
        <Btn onClick={openAdd} small icon={<Plus size={14} />}>Add Product</Btn>
      </div>

      <Input value={search} onChange={setSearch} placeholder="Search products..." style={{ marginBottom: 0 }} />
      <div style={{ marginBottom: 20 }} />

      {Object.keys(grouped).length === 0 && <div style={{ color: "#606880", textAlign: "center", padding: 40 }}>No products found</div>}
      {Object.entries(grouped).map(([cat, prods]) => (
        <div key={cat} style={{ marginBottom: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: getCatColor(cat) }} />
            <div style={{ fontSize: 13, fontWeight: 700, color: getCatColor(cat), textTransform: "uppercase", letterSpacing: 1 }}>{cat}</div>
            <div style={{ fontSize: 12, color: "#606880" }}>({prods.length})</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {prods.map(p => (
              <Card key={p.id} style={{ padding: "12px 16px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ fontSize: 15, fontWeight: 600, color: "#d0d8f0" }}>{p.name}</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <Btn small variant="secondary" onClick={() => openEdit(p)} icon={<Pencil size={13} />}>Edit</Btn>
                    <Btn small variant="danger" onClick={() => del(p.id)} icon={<Trash2 size={13} />}></Btn>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      ))}

      {showModal && (
        <Modal title={editProduct ? "Edit Product" : "Add Product"} onClose={() => setShowModal(false)}>
          <Select label="Category" value={form.category} onChange={v => setForm(f => ({ ...f, category: v }))}
            options={[...categories.map(c => ({ value: c, label: c })), { value: "__new__", label: "+ New Category" }]}
            placeholder="Select category" />
          {form.category === "__new__" && (
            <Input label="New Category Name" value={newCat} onChange={setNewCat} placeholder="e.g. Furniture" />
          )}
          <Input label="Product Name" value={form.name} onChange={v => setForm(f => ({ ...f, name: v }))} placeholder="e.g. Wireless Mouse" />
          <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
            <Btn onClick={save} style={{ flex: 1, justifyContent: "center" }} disabled={!form.name || (!form.category || (form.category === "__new__" && !newCat))} icon={<Check size={15} />}>
              {editProduct ? "Save Changes" : "Add Product"}
            </Btn>
            <Btn variant="secondary" onClick={() => setShowModal(false)} style={{ flex: 1, justifyContent: "center" }} icon={<X size={15} />}>Cancel</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

// DISPATCH ENTRY SCREEN
function DispatchEntry({ editId, onSaved }) {
  const [products] = useState(api.getProducts());
  const [categories] = useState(api.getCategories());
  const [items, setItems] = useState([{ id: Date.now(), category: "", productId: "", quantity: 1 }]);
  const [destination, setDestination] = useState("");
  const [date] = useState(new Date().toISOString().split("T")[0]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (editId) {
      const d = api.getDispatches().find(d => d.id === editId);
      if (d) {
        setDestination(d.destination || "");
        setItems(d.items.map((i, idx) => {
          const p = products.find(pr => pr.id === i.productId);
          return { id: idx, category: p?.category || "", productId: i.productId, quantity: i.quantity };
        }));
      }
    }
  }, [editId]);

  const addItem = () => setItems(its => [...its, { id: Date.now(), category: "", productId: "", quantity: 1 }]);
  const removeItem = (id) => setItems(its => its.filter(i => i.id !== id));
  const updateItem = (id, field, val) => setItems(its => its.map(i => {
    if (i.id !== id) return i;
    const updated = { ...i, [field]: val };
    if (field === "category") updated.productId = "";
    return updated;
  }));

  const getProductsForCategory = (cat) => products.filter(p => p.category === cat);

  const isValid = items.every(i => i.productId && i.quantity > 0) && items.length > 0;

  const save = () => {
    if (!isValid) return;
    const dispatch = {
      ...(editId ? { id: editId } : {}),
      destination, date,
      items: items.map(i => ({ productId: i.productId, quantity: Number(i.quantity) }))
    };
    api.saveDispatch(dispatch);
    setSaved(true);
    setTimeout(() => { setSaved(false); onSaved && onSaved(); }, 1200);
  };

  if (saved) return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 300, gap: 16 }}>
      <div style={{ width: 72, height: 72, borderRadius: "50%", background: "#06D6A020", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Check size={36} color="#06D6A0" strokeWidth={2.5} />
      </div>
      <div style={{ fontSize: 20, fontWeight: 800, color: "#06D6A0" }}>Dispatch Saved!</div>
    </div>
  );

  return (
    <div>
      <div style={{ fontSize: 22, fontWeight: 900, color: "#f0f4ff", marginBottom: 24 }}>
        {editId ? "Edit Dispatch" : "New Dispatch Entry"}
      </div>

      {/* Date */}
      <Card style={{ marginBottom: 20, padding: "12px 16px", display: "flex", alignItems: "center", gap: 10 }}>
        <CalendarDays size={20} color="#FF6B35" />
        <div>
          <div style={{ fontSize: 11, color: "#606880", fontWeight: 700, textTransform: "uppercase" }}>Date (auto)</div>
          <div style={{ fontSize: 15, color: "#d0d8f0", fontWeight: 700 }}>{date}</div>
        </div>
      </Card>

      {/* Products */}
      <div style={{ fontSize: 12, fontWeight: 700, color: "#606880", textTransform: "uppercase", letterSpacing: 1, marginBottom: 14 }}>Products</div>

      {items.map((item, idx) => (
        <Card key={item.id} style={{ marginBottom: 14, position: "relative" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#a0a8c0" }}>Item {idx + 1}</div>
            {items.length > 1 && (
              <button onClick={() => removeItem(item.id)} style={{ background: "#ff3b5520", border: "none", color: "#ff3b55", borderRadius: 8, padding: "4px 10px", cursor: "pointer", fontSize: 12, fontWeight: 700 }}>Remove</button>
            )}
          </div>
          <Select label="Category" value={item.category} onChange={v => updateItem(item.id, "category", v)}
            options={categories} placeholder="Select category" />
          <Select label="Product" value={item.productId} onChange={v => updateItem(item.id, "productId", v)}
            options={getProductsForCategory(item.category).map(p => ({ value: p.id, label: p.name }))}
            placeholder={item.category ? "Select product" : "Select category first"} />
          <Input label="Quantity" value={item.quantity} onChange={v => updateItem(item.id, "quantity", v)} type="number" placeholder="0" />
        </Card>
      ))}

      <Btn variant="ghost" onClick={addItem} style={{ width: "100%", justifyContent: "center", marginBottom: 20 }} icon={<Plus size={15} />}>Add Another Product</Btn>

      <Input label="Destination (optional)" value={destination} onChange={setDestination} placeholder="e.g. Warehouse B, Client Name..." />

      <Btn onClick={save} disabled={!isValid} style={{ width: "100%", justifyContent: "center", marginTop: 8, padding: "16px 24px", fontSize: 16 }} icon={<Check size={17} />}>
        {editId ? "Save Changes" : "Submit Dispatch"}
      </Btn>
    </div>
  );
}

// DISPATCHES LIST
function Dispatches({ navigate }) {
  const [dispatches, setDispatches] = useState([]);
  const [editId, setEditId] = useState(null);
  const [showNew, setShowNew] = useState(false);

  const load = () => {
    const all = api.getDispatches().sort((a, b) => b.date.localeCompare(a.date));
    setDispatches(all);
  };
  useEffect(load, []);

  if (showNew || editId) {
    return (
      <div>
        <button onClick={() => { setShowNew(false); setEditId(null); }} style={{ background: "none", border: "none", color: "#FF6B35", cursor: "pointer", fontSize: 14, fontWeight: 700, marginBottom: 20, padding: 0, display: "flex", alignItems: "center", gap: 6 }}>
          <ArrowLeft size={16} /> Back to List
        </button>
        <DispatchEntry editId={editId} onSaved={() => { setShowNew(false); setEditId(null); load(); }} />
      </div>
    );
  }

  const del = (id) => { if (confirm("Delete this dispatch?")) { api.deleteDispatch(id); load(); } };
  const products = api.getProducts();

  // Group by date
  const grouped = {};
  dispatches.forEach(d => { if (!grouped[d.date]) grouped[d.date] = []; grouped[d.date].push(d); });

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div style={{ fontSize: 22, fontWeight: 900, color: "#f0f4ff" }}>Dispatches</div>
        <Btn onClick={() => setShowNew(true)} small icon={<Plus size={14} />}>New</Btn>
      </div>

      {Object.entries(grouped).map(([date, disps]) => (
        <div key={date} style={{ marginBottom: 28 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#606880", textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>
            {date === new Date().toISOString().split("T")[0] ? "Today" : date}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {disps.map(d => {
              const total = d.items.reduce((s, i) => s + i.quantity, 0);
              const cats = [...new Set(d.items.map(i => products.find(p => p.id === i.productId)?.category).filter(Boolean))];
              return (
                <Card key={d.id} style={{ padding: "16px 18px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                        <span style={{ fontSize: 15, fontWeight: 700, color: "#d0d8f0" }}>{d.destination || "No destination"}</span>
                      </div>
                      <div style={{ fontSize: 12, color: "#606880", marginBottom: 8 }}>
                        {d.items.length} product{d.items.length !== 1 ? "s" : ""} · {total} units total
                      </div>
                      <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                        {cats.map(cat => <Tag key={cat} color={getCatColor(cat)}>{cat}</Tag>)}
                      </div>
                      <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 4 }}>
                        {d.items.map((item, i) => {
                          const p = products.find(pr => pr.id === item.productId);
                          return <div key={i} style={{ fontSize: 12, color: "#a0a8c0" }}>• {p?.name || "Unknown"} — <span style={{ color: "#FF6B35", fontWeight: 700 }}>{item.quantity} units</span></div>;
                        })}
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginLeft: 12 }}>
                      <Btn small variant="secondary" onClick={() => setEditId(d.id)} icon={<Pencil size={13} />}></Btn>
                      <Btn small variant="danger" onClick={() => del(d.id)} icon={<Trash2 size={13} />}></Btn>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      ))}
      {dispatches.length === 0 && <div style={{ color: "#606880", textAlign: "center", padding: 60 }}>No dispatches yet</div>}
    </div>
  );
}

// ANALYSIS SCREEN
function Analysis() {
  const [allDispatches] = useState(api.getDispatches());
  const [allProducts] = useState(api.getProducts());
  const [categories] = useState(api.getCategories());
  const [filterCat, setFilterCat] = useState("all");
  const [filterProduct, setFilterProduct] = useState("all");
  const [duration, setDuration] = useState("14");

  const filteredProducts = filterCat === "all" ? allProducts : allProducts.filter(p => p.category === filterCat);

  const cutoff = new Date(Date.now() - Number(duration) * 86400000).toISOString().split("T")[0];
  const filtered = allDispatches.filter(d => {
    if (d.date < cutoff) return false;
    return d.items.some(item => {
      const p = allProducts.find(pr => pr.id === item.productId);
      if (!p) return false;
      if (filterCat !== "all" && p.category !== filterCat) return false;
      if (filterProduct !== "all" && item.productId !== filterProduct) return false;
      return true;
    });
  });

  // Pie: category breakdown
  const catTotals = {};
  filtered.forEach(d => d.items.forEach(item => {
    const p = allProducts.find(pr => pr.id === item.productId);
    if (!p) return;
    if (filterCat !== "all" && p.category !== filterCat) return;
    if (filterProduct !== "all" && item.productId !== filterProduct) return;
    catTotals[p.category] = (catTotals[p.category] || 0) + item.quantity;
  }));
  const pieData = Object.entries(catTotals).map(([name, value]) => ({ name, value }));

  // Line: trend over time
  const days = [];
  for (let i = Number(duration) - 1; i >= 0; i--) {
    const date = new Date(Date.now() - i * 86400000).toISOString().split("T")[0];
    days.push(date);
  }

  const trendData = days.map(date => {
    const dayDispatches = filtered.filter(d => d.date === date);
    let total = 0;
    dayDispatches.forEach(d => d.items.forEach(item => {
      const p = allProducts.find(pr => pr.id === item.productId);
      if (!p) return;
      if (filterCat !== "all" && p.category !== filterCat) return;
      if (filterProduct !== "all" && item.productId !== filterProduct) return;
      total += item.quantity;
    }));
    return { date: date.slice(5), total };
  });

  const totalUnits = Object.values(catTotals).reduce((a, b) => a + b, 0);
  const peakDay = trendData.reduce((a, b) => b.total > a.total ? b : a, { total: 0 });

  return (
    <div>
      <div style={{ fontSize: 22, fontWeight: 900, color: "#f0f4ff", marginBottom: 24 }}>Analysis</div>

      {/* Filters */}
      <Card style={{ marginBottom: 24, padding: "16px 18px" }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#606880", textTransform: "uppercase", letterSpacing: 1, marginBottom: 14 }}>Filters</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Select label="Category" value={filterCat} onChange={v => { setFilterCat(v); setFilterProduct("all"); }}
            options={[{ value: "all", label: "All Categories" }, ...categories.map(c => ({ value: c, label: c }))]} />
          <Select label="Product" value={filterProduct} onChange={setFilterProduct}
            options={[{ value: "all", label: "All Products" }, ...filteredProducts.map(p => ({ value: p.id, label: p.name }))]} />
        </div>
        <Select label="Duration" value={duration} onChange={setDuration}
          options={[{ value: "7", label: "Last 7 days" }, { value: "14", label: "Last 14 days" }, { value: "30", label: "Last 30 days" }]} />
      </Card>

      {/* Summary Stats */}
      <div style={{ display: "flex", gap: 12, marginBottom: 24, flexWrap: "wrap" }}>
        {[
          { label: "Total Units", value: totalUnits, color: "#FF6B35" },
          { label: "Dispatches", value: filtered.length, color: "#118AB2" },
          { label: "Peak Day", value: peakDay.total, color: "#06D6A0" },
        ].map(s => (
          <Card key={s.label} style={{ flex: 1, minWidth: 90, padding: "14px 16px" }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#606880", textTransform: "uppercase", letterSpacing: 1 }}>{s.label}</div>
            <div style={{ fontSize: 28, fontWeight: 900, color: s.color, marginTop: 6 }}>{s.value}</div>
          </Card>
        ))}
      </div>

      {/* Pie Chart */}
      <Card style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: "#a0a8c0", marginBottom: 16 }}>CATEGORY BREAKDOWN</div>
        {pieData.length === 0 ? (
          <div style={{ color: "#606880", textAlign: "center", padding: 40 }}>No data for selected filters</div>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={3} dataKey="value">
                  {pieData.map((entry, i) => <Cell key={i} fill={getCatColor(entry.name)} />)}
                </Pie>
                <Tooltip formatter={(v) => [`${v} units`, ""]} contentStyle={{ background: "#1e2230", border: "1px solid #2a3045", borderRadius: 8, color: "#f0f4ff" }} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center", marginTop: 8 }}>
              {pieData.map((entry, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <div style={{ width: 10, height: 10, borderRadius: "50%", background: getCatColor(entry.name) }} />
                  <span style={{ fontSize: 12, color: "#a0a8c0" }}>{entry.name}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: getCatColor(entry.name) }}>{Math.round(entry.value / totalUnits * 100)}%</span>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      {/* Trend Line Chart */}
      <Card style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: "#a0a8c0", marginBottom: 16 }}>DISPATCH TREND</div>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={trendData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2a3045" />
            <XAxis dataKey="date" tick={{ fill: "#606880", fontSize: 10 }} tickLine={false} />
            <YAxis tick={{ fill: "#606880", fontSize: 10 }} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ background: "#1e2230", border: "1px solid #2a3045", borderRadius: 8, color: "#f0f4ff" }} />
            <Line type="monotone" dataKey="total" stroke="#FF6B35" strokeWidth={2.5} dot={{ fill: "#FF6B35", r: 3 }} activeDot={{ r: 6, fill: "#FF6B35" }} name="Units" />
          </LineChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
const NAV = [
  { id: "dashboard", label: "Home", Icon: Home },
  { id: "dispatch", label: "Dispatch", Icon: Package },
  { id: "products", label: "Products", Icon: Grid },
  { id: "analysis", label: "Analysis", Icon: BarChart2 },
];

export default function App() {
  const [screen, setScreen] = useState("dashboard");
  const navigate = (s) => setScreen(s);

  const screens = {
    dashboard: <Dashboard navigate={navigate} />,
    dispatch: <Dispatches navigate={navigate} />,
    products: <Products />,
    analysis: <Analysis />,
  };

  return (
    <div style={{ fontFamily: "'Sora', 'DM Sans', system-ui, sans-serif", background: "#0c0f1a", minHeight: "100vh", color: "#f0f4ff" }}>
      <link href="https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800;900&display=swap" rel="stylesheet" />

      {/* Top Bar */}
      <div style={{ position: "sticky", top: 0, zIndex: 100, background: "#0c0f1a", borderBottom: "1.5px solid #1e2230", padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 10, background: "linear-gradient(135deg, #FF6B35, #F7931E)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Package size={17} color="#fff" />
          </div>
          <div style={{ fontSize: 16, fontWeight: 900, letterSpacing: -.3, color: "#f0f4ff" }}>DispatchPro</div>
        </div>
        <div style={{ fontSize: 12, color: "#606880" }}>{new Date().toLocaleDateString("en-IN", { month: "short", day: "numeric" })}</div>
      </div>

      {/* Content */}
      <div style={{ padding: "20px 16px 100px", maxWidth: 520, margin: "0 auto" }}>
        {screens[screen]}
      </div>

      {/* Bottom Nav */}
      <div style={{
        position: "fixed", bottom: 0, left: 0, right: 0, background: "#111420",
        borderTop: "1.5px solid #1e2230", display: "flex", padding: "10px 0 16px"
      }}>
        {NAV.map(n => (
          <button key={n.id} onClick={() => navigate(n.id)} style={{
            flex: 1, background: "none", border: "none", cursor: "pointer", display: "flex",
            flexDirection: "column", alignItems: "center", gap: 4, padding: "8px 0", transition: "all .15s"
          }}>
            <n.Icon size={20} color={screen === n.id ? "#FF6B35" : "#606880"} strokeWidth={screen === n.id ? 2.5 : 1.8} />
            <div style={{ fontSize: 10, fontWeight: 700, color: screen === n.id ? "#FF6B35" : "#606880", letterSpacing: .5 }}>{n.label}</div>
            {screen === n.id && <div style={{ width: 4, height: 4, borderRadius: "50%", background: "#FF6B35" }} />}
          </button>
        ))}
      </div>
    </div>
  );
}
