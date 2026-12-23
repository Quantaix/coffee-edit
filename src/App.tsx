import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  AppData,
  CartItem,
  Category,
  Coffee,
  HERO_IMAGE,
  Ingredient,
  Order,
  RecipeItem,
  Unit,
  calculatePrice,
  defaultStrengthLevels,
  makeDefaultData,
  money,
  unitMoney,
  withHousePhoto,
} from "./data";

const STORAGE_KEY = "coffee-edit-data-v1";
type Page = "home" | "builder" | "coffees" | "cart" | "admin";

const loadData = (): AppData => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as AppData;
      return {
        ...parsed,
        coffees: parsed.coffees.map(withHousePhoto),
        strengthLevels:
          parsed.strengthLevels?.length > 0
            ? parsed.strengthLevels
            : defaultStrengthLevels.map((item) => ({ ...item })),
      };
    }
  } catch {
    // A fresh dataset is safer than a broken experience when local data is malformed.
  }
  return makeDefaultData();
};

const uid = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const prepareUploadedImage = (file: File) =>
  new Promise<string>((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please choose an image file."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("The image could not be opened."));
      image.onload = () => {
        const maxDimension = 1200;
        const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("The image could not be prepared."));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

const routeFromHash = (): Page => {
  const route = window.location.hash.replace("#/", "") as Page;
  return ["home", "builder", "coffees", "cart", "admin"].includes(route) ? route : "home";
};

function Button({
  children,
  onClick,
  type = "button",
  variant = "primary",
  disabled = false,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  variant?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`btn btn-${variant} ${className}`}
    >
      {children}
    </button>
  );
}

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div>
            <p className="eyebrow">Coffee Edit Admin</p>
            <h2>{title}</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Close dialog">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function CoffeeCard({
  coffee,
  onAdd,
  onCustomize,
}: {
  coffee: Coffee;
  onAdd: (coffee: Coffee) => void;
  onCustomize: (coffee: Coffee) => void;
}) {
  return (
    <article className="coffee-card">
      <div className="coffee-image">
        <img
          src={coffee.image || HERO_IMAGE}
          alt={coffee.name}
          onError={(event) => {
            event.currentTarget.src = HERO_IMAGE;
          }}
        />
        <span>{coffee.sizes.join(" · ")}</span>
      </div>
      <div className="coffee-card-body">
        <div className="card-title-row">
          <h3>{coffee.name}</h3>
          <strong>{money(coffee.price)}</strong>
        </div>
        <p>{coffee.description}</p>
        <div className="card-actions">
          <Button onClick={() => onAdd(coffee)}>Add to cart</Button>
          <Button variant="secondary" onClick={() => onCustomize(coffee)}>
            Customize
          </Button>
        </div>
      </div>
    </article>
  );
}

function Builder({
  data,
  seedCoffee,
  editingItem,
  onAdd,
  onSaveEdit,
  onCancelEdit,
}: {
  data: AppData;
  seedCoffee: Coffee | null;
  editingItem: CartItem | null;
  onAdd: (item: CartItem) => void;
  onSaveEdit: (item: CartItem) => void;
  onCancelEdit: () => void;
}) {
  const [name, setName] = useState(editingItem?.name || seedCoffee?.name || "My Coffee Edit");
  const [basePrice, setBasePrice] = useState(editingItem?.basePrice ?? seedCoffee?.price ?? 160);
  const [size, setSize] = useState(editingItem?.size || seedCoffee?.sizes[0] || "Regular");
  const [preparation, setPreparation] = useState(
    editingItem?.preparation ||
      (seedCoffee?.name.toLowerCase().includes("iced") || seedCoffee?.name.toLowerCase().includes("cold")
        ? "Iced"
        : "Hot"),
  );
  const [foam, setFoam] = useState(editingItem?.foam || "Silky");
  const [strength, setStrength] = useState(data.strengthLevels[1]?.name || "Balanced");
  const [ice, setIce] = useState("Regular");
  const [selected, setSelected] = useState<Record<string, number>>(() => {
    if (editingItem) {
      return Object.fromEntries(
        editingItem.ingredients.map((item) => [item.ingredientId, item.quantity]),
      );
    }
    if (seedCoffee?.recipe.length) {
      return Object.fromEntries(
        seedCoffee.recipe.map((item) => [item.ingredientId, item.quantity]),
      );
    }
    const firstBean = data.ingredients.find(
      (ingredient) => ingredient.categoryId === "beans" && ingredient.available,
    );
    return firstBean
      ? { [firstBean.id]: data.strengthLevels[1]?.grams || 18 }
      : {};
  });

  useEffect(() => {
    if (editingItem) {
      setName(editingItem.name);
      setBasePrice(editingItem.basePrice);
      setSize(editingItem.size);
      setPreparation(editingItem.preparation);
      setFoam(editingItem.foam);
      const nextSelected = Object.fromEntries(
        editingItem.ingredients.map((item) => [item.ingredientId, item.quantity]),
      );
      const firstSelectedBean = data.ingredients.find(
        (ingredient) => ingredient.categoryId === "beans" && nextSelected[ingredient.id] !== undefined,
      );
      const matchedLevel = firstSelectedBean
        ? data.strengthLevels.find((level) => level.grams === nextSelected[firstSelectedBean.id])
        : undefined;
      setStrength(matchedLevel?.name || data.strengthLevels[1]?.name || "Balanced");
      setSelected(nextSelected);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setName(seedCoffee?.name || "My Coffee Edit");
    setBasePrice(seedCoffee?.price || 160);
    setSize(seedCoffee?.sizes[0] || "Regular");
    const balanced = data.strengthLevels[1] || data.strengthLevels[0];
    setStrength(balanced?.name || "Balanced");
    const nextSelected = Object.fromEntries(
      (seedCoffee?.recipe || []).map((item) => [item.ingredientId, item.quantity]),
    );
    const beanIds = data.ingredients
      .filter((ingredient) => ingredient.categoryId === "beans")
      .map((ingredient) => ingredient.id);
    const selectedBeanIds = beanIds.filter((id) => nextSelected[id] !== undefined);
    const targetBeanIds =
      selectedBeanIds.length > 0
        ? selectedBeanIds
        : beanIds.filter(
          (id) => data.ingredients.find((ingredient) => ingredient.id === id)?.available,
        ).slice(0, 1);
    targetBeanIds.forEach((id) => {
      nextSelected[id] = balanced?.grams || 18;
    });
    setSelected(nextSelected);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [seedCoffee, editingItem, data.strengthLevels, data.ingredients]);

  const recipeItems = Object.entries(selected)
    .filter(([, quantity]) => quantity > 0)
    .map(([ingredientId, quantity]) => ({ ingredientId, quantity }));
  const pricing = calculatePrice(basePrice, recipeItems, data.ingredients, size);

  const toggleIngredient = (ingredient: Ingredient) => {
    setSelected((current) => {
      if (current[ingredient.id]) {
        const next = { ...current };
        delete next[ingredient.id];
        return next;
      }
      const defaultQuantity =
        ingredient.categoryId === "beans"
          ? data.strengthLevels.find((item) => item.name === strength)?.grams || 18
          : ingredient.unit === "gram"
            ? 18
            : ingredient.unit === "ml"
              ? 120
              : 1;
      return { ...current, [ingredient.id]: defaultQuantity };
    });
  };

  const stepFor = (unit: Unit) => (unit === "ml" ? 10 : unit === "gram" ? 1 : 1);

  const changeStrength = (levelName: string) => {
    const level = data.strengthLevels.find((item) => item.name === levelName);
    if (!level) return;
    setStrength(levelName);
    setSelected((current) => {
      const beanIds = data.ingredients
        .filter((ingredient) => ingredient.categoryId === "beans")
        .map((ingredient) => ingredient.id);
      const selectedBeanIds = beanIds.filter((id) => current[id] !== undefined);
      const targetBeanIds =
        selectedBeanIds.length > 0
          ? selectedBeanIds
          : beanIds.filter(
            (id) => data.ingredients.find((ingredient) => ingredient.id === id)?.available,
          ).slice(0, 1);
      return {
        ...current,
        ...Object.fromEntries(targetBeanIds.map((id) => [id, level.grams])),
      };
    });
  };

  return (
    <main className="page builder-page">
      <section className="page-heading">
        <div>
          <p className="eyebrow">The Coffee Lab</p>
          <h1>Make it unmistakably yours.</h1>
          <p>Every choice is priced live. Select one or many ingredients from any category.</p>
        </div>
        <div className="step-marker">
          <span>01</span>
          <p>Choose</p>
          <span>02</span>
          <p>Tune</p>
          <span>03</span>
          <p>Enjoy</p>
        </div>
      </section>

      <div className="builder-layout">
        <div className="builder-controls">
          <section className="panel essentials">
            <div className="section-title">
              <div>
                <p className="eyebrow">Foundation</p>
                <h2>Your cup</h2>
              </div>
            </div>
            <div className="control-grid">
              <Field label="Name your coffee">
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="My Coffee Edit"
                  maxLength={50}
                />
              </Field>
              <Field label="Coffee size">
                <select value={size} onChange={(event) => setSize(event.target.value)}>
                  {["Regular", "Large"].map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </Field>
              <Field label="Strength">
                <select value={strength} onChange={(event) => changeStrength(event.target.value)}>
                  {data.strengthLevels.map((level) => (
                    <option key={level.id} value={level.name}>
                      {level.name} · {level.grams}g beans
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Preparation">
                <select value={preparation} onChange={(event) => setPreparation(event.target.value)}>
                  <option>Hot</option>
                  <option>Iced</option>
                </select>
              </Field>
              <Field label="Foam">
                <select value={foam} onChange={(event) => setFoam(event.target.value)}>
                  {["None", "Light", "Silky", "Extra"].map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </Field>
              {preparation === "Iced" && (
                <Field label="Ice quantity">
                  <select value={ice} onChange={(event) => setIce(event.target.value)}>
                    {["Light", "Regular", "Extra"].map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </Field>
              )}
            </div>
          </section>

          {data.categories.map((category, index) => {
            const options = data.ingredients.filter(
              (ingredient) => ingredient.categoryId === category.id && ingredient.available,
            );
            if (!options.length) return null;
            return (
              <section className="panel ingredient-section" key={category.id}>
                <div className="section-title">
                  <div>
                    <p className="eyebrow">Edit {String(index + 1).padStart(2, "0")}</p>
                    <h2>{category.name}</h2>
                  </div>
                  <span>{options.length} options</span>
                </div>
                <div className="ingredient-grid">
                  {options.map((ingredient) => {
                    const quantity = selected[ingredient.id] || 0;
                    return (
                      <div
                        className={`ingredient-card ${quantity ? "selected" : ""}`}
                        key={ingredient.id}
                      >
                        <button className="ingredient-select" onClick={() => toggleIngredient(ingredient)}>
                          <span className="check">{quantity ? "✓" : ""}</span>
                          <span>
                            <strong>{ingredient.name}</strong>
                            <small>
                              {unitMoney(ingredient.price)} / {ingredient.unit}
                            </small>
                          </span>
                        </button>
                        {quantity > 0 && (
                          <div className="quantity-control">
                            <button
                              onClick={() =>
                                setSelected((current) => ({
                                  ...current,
                                  [ingredient.id]: Math.max(
                                    stepFor(ingredient.unit),
                                    quantity - stepFor(ingredient.unit),
                                  ),
                                }))
                              }
                            >
                              −
                            </button>
                            <label>
                              <input
                                type="number"
                                min="0"
                                value={quantity}
                                onChange={(event) =>
                                  setSelected((current) => ({
                                    ...current,
                                    [ingredient.id]: Math.max(0, Number(event.target.value)),
                                  }))
                                }
                              />
                              <span>{ingredient.unit}</span>
                            </label>
                            <button
                              onClick={() =>
                                setSelected((current) => ({
                                  ...current,
                                  [ingredient.id]: quantity + stepFor(ingredient.unit),
                                }))
                              }
                            >
                              +
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <aside className="price-card">
          <p className="eyebrow">Live recipe</p>
          <h2>{name.trim() || "My Coffee Edit"}</h2>
          <div className="cup-visual">
            <img className="cup-visual-logo" src="/logo.png" alt="Coffee Edit Logo" />
          </div>
          <div className="recipe-meta">
            <span>{size}</span>
            <span>{preparation}</span>
            <span>{strength}</span>
            <span>{foam} foam</span>
            {preparation === "Iced" && <span>{ice} ice</span>}
          </div>
          <div className="price-lines">
            <div>
              <span>Coffee starting price</span>
              <span>{money(basePrice)}</span>
            </div>
            {pricing.lines.map((line) => (
              <div key={line.ingredientId}>
                <span>
                  {line.ingredient.name} × {line.quantity}
                </span>
                <span>{money(line.cost)}</span>
              </div>
            ))}
            {pricing.sizeCharge > 0 && (
              <div>
                <span>Large size</span>
                <span>{money(pricing.sizeCharge)}</span>
              </div>
            )}
          </div>
          <div className="price-total">
            <span>Your total</span>
            <strong>{money(pricing.total)}</strong>
          </div>
          <p className="starting-price-note">
            The starting price covers your prepared coffee. Only the ingredients and size upgrades
            listed above are added to it.
          </p>
          <Button
            className="full"
            onClick={() => {
              const item: CartItem = {
                id: editingItem ? editingItem.id : uid("cart"),
                name: name.trim() || "My Coffee Edit",
                size,
                preparation,
                foam,
                basePrice,
                ingredients: recipeItems,
                unitPrice: pricing.total,
                quantity: editingItem ? editingItem.quantity : 1,
              };
              if (editingItem) {
                onSaveEdit(item);
              } else {
                onAdd(item);
              }
            }}
          >
            {editingItem ? "Update cart item" : "Add this edit to cart"}
          </Button>
          {editingItem && (
            <Button variant="ghost" className="full" onClick={onCancelEdit}>
              Cancel editing
            </Button>
          )}
          <small className="summary-note">Pricing includes each selected ingredient exactly once.</small>
        </aside>
      </div>
    </main>
  );
}

function CartPage({
  data,
  updateData,
  onContinue,
  onEdit,
}: {
  data: AppData;
  updateData: (updater: (current: AppData) => AppData) => void;
  onContinue: () => void;
  onEdit: (item: CartItem) => void;
}) {
  const [checkout, setCheckout] = useState(false);
  const [confirmed, setConfirmed] = useState<Order | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const toggleExpanded = (id: string) =>
    setExpandedIds((current) => ({ ...current, [id]: !current[id] }));
  const subtotal = data.cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const delivery = subtotal > 0 ? (subtotal >= 1500 ? 0 : 180) : 0;

  const changeQuantity = (id: string, delta: number) =>
    updateData((current) => ({
      ...current,
      cart: current.cart.map((item) =>
        item.id === id ? { ...item, quantity: Math.max(1, item.quantity + delta) } : item,
      ),
    }));

  const placeOrder = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const order: Order = {
      id: `CE-${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toISOString(),
      customer: {
        name: String(form.get("name")),
        phone: String(form.get("phone")),
        address: String(form.get("address")),
        notes: String(form.get("notes") || ""),
      },
      items: data.cart,
      subtotal,
      delivery,
      total: subtotal + delivery,
      status: "Received",
    };
    updateData((current) => ({ ...current, orders: [order, ...current.orders], cart: [] }));
    setConfirmed(order);
    setCheckout(false);
  };

  if (confirmed) {
    return (
      <main className="page centered-page">
        <section className="confirmation-card">
          <div className="confirmation-mark">✓</div>
          <p className="eyebrow">Order received</p>
          <h1>Your coffee edit is in.</h1>
          <p>Thank you, {confirmed.customer.name}. Your order details have been saved.</p>
          <div className="confirmation-details">
            <span>Order number</span>
            <strong>{confirmed.id}</strong>
            <span>Total</span>
            <strong>{money(confirmed.total)}</strong>
          </div>
          <Button onClick={onContinue}>Continue browsing</Button>
        </section>
      </main>
    );
  }

  return (
    <main className="page">
      <section className="page-heading compact">
        <div>
          <p className="eyebrow">Your order</p>
          <h1>Cart</h1>
          <p>Review every detail before placing your order.</p>
        </div>
      </section>
      {!data.cart.length ? (
        <div className="empty-state">
          <span>0 items</span>
          <h2>Your cart is waiting for a great coffee.</h2>
          <p>Choose a house favorite or build a drink from the first bean up.</p>
          <Button onClick={onContinue}>Browse coffees</Button>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items">
            {data.cart.map((item) => {
              const isExpanded = Boolean(expandedIds[item.id]);
              return (
                <article
                  className={`cart-item${isExpanded ? " expanded" : ""}`}
                  key={item.id}
                >
                  <div className="cart-thumb">
                    <img className="cart-thumb-logo" src="/logo.png" alt="Coffee Edit Logo" />
                  </div>
                  <div className="cart-copy">
                    <h3>{item.name}</h3>
                    <p>
                      {item.size} · {item.preparation} · {item.foam} foam
                    </p>
                  </div>
                  <div className="cart-quantity quantity-control">
                    <button onClick={() => changeQuantity(item.id, -1)}>−</button>
                    <strong>{item.quantity}</strong>
                    <button onClick={() => changeQuantity(item.id, 1)}>+</button>
                  </div>
                  <strong>{money(item.unitPrice * item.quantity)}</strong>
                  <div className="cart-actions">
                    <button onClick={() => onEdit(item)}>Edit</button>
                    <button
                      className="text-danger"
                      onClick={() =>
                        updateData((current) => ({
                          ...current,
                          cart: current.cart.filter((entry) => entry.id !== item.id),
                        }))
                      }
                    >
                      Remove
                    </button>
                  </div>
                  {item.ingredients.length > 0 && (
                    <button
                      className="cart-expand-btn"
                      onClick={() => toggleExpanded(item.id)}
                      aria-expanded={isExpanded}
                      aria-label={isExpanded ? "Hide ingredients" : "Show ingredients"}
                    >
                      <span className="cart-expand-arrow" />
                    </button>
                  )}
                  {isExpanded && item.ingredients.length > 0 && (
                    <div className="cart-ingredients-panel">
                      <ul>
                        {item.ingredients.map((recipe) => {
                          const ingredient = data.ingredients.find(
                            (entry) => entry.id === recipe.ingredientId,
                          );
                          return (
                            <li key={recipe.ingredientId}>
                              <span>{ingredient ? ingredient.name : recipe.ingredientId}</span>
                              <span>
                                {recipe.quantity} {ingredient ? ingredient.unit : ""}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          <aside className="order-summary panel">
            <p className="eyebrow">Summary</p>
            <h2>Order total</h2>
            <div>
              <span>Subtotal</span>
              <strong>{money(subtotal)}</strong>
            </div>
            <div>
              <span>Delivery</span>
              <strong>{delivery ? money(delivery) : "Complimentary"}</strong>
            </div>
            <div className="grand-total">
              <span>Total</span>
              <strong>{money(subtotal + delivery)}</strong>
            </div>
            <Button className="full" onClick={() => setCheckout(true)}>
              Proceed to checkout
            </Button>
          </aside>
        </div>
      )}
      {checkout && (
        <Modal title="Checkout details" onClose={() => setCheckout(false)}>
          <form className="form-stack" onSubmit={placeOrder}>
            <div className="form-grid">
              <Field label="Full name">
                <input name="name" required placeholder="Your name" />
              </Field>
              <Field label="Phone number">
                <input name="phone" required placeholder="03XX 0000000" />
              </Field>
            </div>
            <Field label="Delivery address">
              <textarea name="address" required rows={3} placeholder="House, street, area and city" />
            </Field>
            <Field label="Order notes">
              <textarea name="notes" rows={2} placeholder="Optional delivery notes" />
            </Field>
            <div className="modal-actions">
              <Button variant="ghost" onClick={() => setCheckout(false)}>
                Cancel
              </Button>
              <Button type="submit">Place order · {money(subtotal + delivery)}</Button>
            </div>
          </form>
        </Modal>
      )}
    </main>
  );
}

type AdminTab = "overview" | "coffees" | "ingredients" | "categories" | "orders" | "data";

function Admin({
  data,
  updateData,
}: {
  data: AppData;
  updateData: (updater: (current: AppData) => AppData) => void;
}) {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [coffeeForm, setCoffeeForm] = useState<Partial<Coffee> | null>(null);
  const [ingredientForm, setIngredientForm] = useState<Partial<Ingredient> | null>(null);
  const [categoryForm, setCategoryForm] = useState<Partial<Category> | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const deleteCoffee = (coffee: Coffee) => {
    if (window.confirm(`Delete ${coffee.name}? This cannot be undone.`)) {
      updateData((current) => ({
        ...current,
        coffees: current.coffees.filter((item) => item.id !== coffee.id),
      }));
    }
  };

  const deleteIngredient = (ingredient: Ingredient) => {
    if (window.confirm(`Delete ${ingredient.name}? It will also be removed from coffee recipes.`)) {
      updateData((current) => ({
        ...current,
        ingredients: current.ingredients.filter((item) => item.id !== ingredient.id),
        coffees: current.coffees.map((coffee) => ({
          ...coffee,
          recipe: coffee.recipe.filter((item) => item.ingredientId !== ingredient.id),
        })),
      }));
    }
  };

  const saveCoffee = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const id = coffeeForm?.id || uid("coffee");
    const recipeIds = form.getAll("recipe").map(String);
    const coffee: Coffee = {
      id,
      name: String(form.get("name")),
      description: String(form.get("description")),
      price: Number(form.get("price")),
      image: String(form.get("image")) || HERO_IMAGE,
      sizes: String(form.get("sizes"))
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      recipe: recipeIds.map((ingredientId) => ({
        ingredientId,
        quantity:
          coffeeForm?.recipe?.find((item) => item.ingredientId === ingredientId)?.quantity || 1,
      })),
      available: form.get("available") === "on",
    };
    updateData((current) => ({
      ...current,
      coffees: current.coffees.some((item) => item.id === id)
        ? current.coffees.map((item) => (item.id === id ? coffee : item))
        : [coffee, ...current.coffees],
    }));
    setCoffeeForm(null);
  };

  const saveIngredient = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const id = ingredientForm?.id || uid("ingredient");
    const ingredient: Ingredient = {
      id,
      name: String(form.get("name")),
      categoryId: String(form.get("categoryId")),
      price: Number(form.get("price")),
      unit: String(form.get("unit")) as Unit,
      available: form.get("available") === "on",
    };
    updateData((current) => ({
      ...current,
      ingredients: current.ingredients.some((item) => item.id === id)
        ? current.ingredients.map((item) => (item.id === id ? ingredient : item))
        : [ingredient, ...current.ingredients],
    }));
    setIngredientForm(null);
  };

  const saveCategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const id = categoryForm?.id || uid("category");
    const category = { id, name: String(form.get("name")) };
    updateData((current) => ({
      ...current,
      categories: current.categories.some((item) => item.id === id)
        ? current.categories.map((item) => (item.id === id ? category : item))
        : [...current.categories, category],
    }));
    setCategoryForm(null);
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `coffee-edit-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const importData = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppData;
        if (!parsed.categories || !parsed.ingredients || !parsed.coffees || !parsed.cart || !parsed.orders) {
          throw new Error("Missing data groups");
        }
        updateData(() => ({
          ...parsed,
          coffees: parsed.coffees.map(withHousePhoto),
          strengthLevels:
            parsed.strengthLevels?.length > 0
              ? parsed.strengthLevels
              : defaultStrengthLevels.map((item) => ({ ...item })),
        }));
        window.alert("Coffee Edit data imported successfully.");
      } catch {
        window.alert("That file is not a valid Coffee Edit backup.");
      }
    };
    reader.readAsText(file);
  };

  const navItems: Array<[AdminTab, string]> = [
    ["overview", "Overview"],
    ["coffees", "Premade coffees"],
    ["ingredients", "Ingredients"],
    ["categories", "Categories"],
    ["orders", "Orders"],
    ["data", "Data management"],
  ];

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <p className="eyebrow">Coffee Edit Admin</p>
        <h2>Control room</h2>
        <nav>
          {navItems.map(([value, label]) => (
            <button className={tab === value ? "active" : ""} key={value} onClick={() => setTab(value)}>
              <span>{String(navItems.findIndex((item) => item[0] === value) + 1).padStart(2, "0")}</span>
              {label}
            </button>
          ))}
        </nav>
        <div className="admin-note">
          <strong>Menu control</strong>
          <p>Update products, ingredients, pricing and orders from one place.</p>
        </div>
      </aside>

      <section className="admin-content">
        <header className="admin-header">
          <div>
            <p className="eyebrow">Coffee Edit / Admin</p>
            <h1>{navItems.find((item) => item[0] === tab)?.[1]}</h1>
          </div>
          <span className="live-badge">Changes saved</span>
        </header>

        {tab === "overview" && (
          <>
            <div className="stat-grid">
              {[
                ["Premade coffees", data.coffees.length],
                ["Ingredients", data.ingredients.length],
                ["Categories", data.categories.length],
                ["Orders", data.orders.length],
              ].map(([label, value], index) => (
                <article className="stat-card" key={label}>
                  <span>0{index + 1}</span>
                  <strong>{value}</strong>
                  <p>{label}</p>
                </article>
              ))}
            </div>
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <p className="eyebrow">Quick actions</p>
                  <h2>Manage the menu</h2>
                </div>
              </div>
              <div className="quick-grid">
                <button onClick={() => { setTab("coffees"); setCoffeeForm({ available: true, sizes: ["Regular", "Large"], recipe: [] }); }}>
                  <span>New</span>
                  <strong>Add a coffee</strong>
                  <p>Create a premade drink and publish it instantly.</p>
                </button>
                <button onClick={() => { setTab("ingredients"); setIngredientForm({ available: true, unit: "serving" }); }}>
                  <span>New</span>
                  <strong>Add an ingredient</strong>
                  <p>Extend the customer builder with live pricing.</p>
                </button>
                <button onClick={() => setTab("orders")}>
                  <span>{data.orders.length}</span>
                  <strong>Review orders</strong>
                  <p>Review customer details and complete order summaries.</p>
                </button>
              </div>
            </section>
          </>
        )}

        {tab === "coffees" && (
          <section className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <p className="eyebrow">{data.coffees.length} products</p>
                <h2>Premade menu</h2>
              </div>
              <Button onClick={() => setCoffeeForm({ available: true, sizes: ["Regular", "Large"], recipe: [] })}>
                Add coffee
              </Button>
            </div>
            <div className="admin-list">
              {data.coffees.map((coffee) => (
                <article key={coffee.id}>
                  <img
                    src={coffee.image || HERO_IMAGE}
                    alt=""
                    onError={(event) => {
                      event.currentTarget.src = HERO_IMAGE;
                    }}
                  />
                  <div className="admin-item-copy">
                    <h3>{coffee.name}</h3>
                    <p>{coffee.description}</p>
                    <small>{coffee.sizes.join(", ")} · {coffee.recipe.length} recipe items</small>
                  </div>
                  <strong>{money(coffee.price)}</strong>
                  <button
                    className={`status-pill ${coffee.available ? "on" : "off"}`}
                    onClick={() =>
                      updateData((current) => ({
                        ...current,
                        coffees: current.coffees.map((item) =>
                          item.id === coffee.id ? { ...item, available: !item.available } : item,
                        ),
                      }))
                    }
                  >
                    {coffee.available ? "Available" : "Hidden"}
                  </button>
                  <div className="row-actions">
                    <button onClick={() => setCoffeeForm(coffee)}>Edit</button>
                    <button className="text-danger" onClick={() => deleteCoffee(coffee)}>Delete</button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {tab === "ingredients" && (
          <section className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <p className="eyebrow">{data.ingredients.length} ingredients</p>
                <h2>Ingredient library</h2>
              </div>
              <Button onClick={() => setIngredientForm({ available: true, unit: "serving" })}>
                Add ingredient
              </Button>
            </div>
            <div className="strength-admin">
              <div>
                <p className="eyebrow">Coffee strength</p>
                <h3>Bean weight by strength</h3>
                <p>
                  These gram values update the selected coffee beans when a customer changes
                  strength.
                </p>
              </div>
              <div className="strength-level-grid">
                {data.strengthLevels.map((level) => (
                  <label key={level.id}>
                    <span>{level.name}</span>
                    <div>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={level.grams}
                        onChange={(event) => {
                          const grams = Math.max(1, Number(event.target.value) || 1);
                          updateData((current) => ({
                            ...current,
                            strengthLevels: current.strengthLevels.map((item) =>
                              item.id === level.id ? { ...item, grams } : item,
                            ),
                          }));
                        }}
                      />
                      <span>grams</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>
            {data.categories.map((category) => {
              const entries = data.ingredients.filter((item) => item.categoryId === category.id);
              return (
                <div className="ingredient-admin-group" key={category.id}>
                  <h3>
                    {category.name} <span>{entries.length}</span>
                  </h3>
                  <div className="compact-list">
                    {entries.map((ingredient) => (
                      <article key={ingredient.id}>
                        <div>
                          <strong>{ingredient.name}</strong>
                          <p>{unitMoney(ingredient.price)} per {ingredient.unit}</p>
                        </div>
                        <button
                          className={`status-pill ${ingredient.available ? "on" : "off"}`}
                          onClick={() =>
                            updateData((current) => ({
                              ...current,
                              ingredients: current.ingredients.map((item) =>
                                item.id === ingredient.id
                                  ? { ...item, available: !item.available }
                                  : item,
                              ),
                            }))
                          }
                        >
                          {ingredient.available ? "Enabled" : "Disabled"}
                        </button>
                        <div className="row-actions">
                          <button onClick={() => setIngredientForm(ingredient)}>Edit</button>
                          <button className="text-danger" onClick={() => deleteIngredient(ingredient)}>
                            Delete
                          </button>
                        </div>
                      </article>
                    ))}
                    {!entries.length && <p className="muted-row">No ingredients in this category yet.</p>}
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {tab === "categories" && (
          <section className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <p className="eyebrow">Builder structure</p>
                <h2>Ingredient categories</h2>
              </div>
              <Button onClick={() => setCategoryForm({})}>Add category</Button>
            </div>
            <div className="category-admin-grid">
              {data.categories.map((category) => {
                const count = data.ingredients.filter((item) => item.categoryId === category.id).length;
                return (
                  <article key={category.id}>
                    <span>{count}</span>
                    <h3>{category.name}</h3>
                    <p>{count} linked ingredients</p>
                    <div className="row-actions">
                      <button onClick={() => setCategoryForm(category)}>Rename</button>
                      <button
                        className="text-danger"
                        disabled={count > 0}
                        title={count ? "Remove linked ingredients first" : ""}
                        onClick={() => {
                          if (window.confirm(`Delete the empty ${category.name} category?`)) {
                            updateData((current) => ({
                              ...current,
                              categories: current.categories.filter((item) => item.id !== category.id),
                            }));
                          }
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {tab === "orders" && (
          <section className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <p className="eyebrow">Order history</p>
                <h2>Orders</h2>
              </div>
            </div>
            {!data.orders.length ? (
              <p className="muted-row">No orders have been placed yet.</p>
            ) : (
              <div className="orders-list">
                {data.orders.map((order) => (
                  <details key={order.id}>
                    <summary>
                      <div>
                        <strong>{order.id}</strong>
                        <span>{order.customer.name} · {new Date(order.createdAt).toLocaleString()}</span>
                      </div>
                      <span>{order.items.reduce((sum, item) => sum + item.quantity, 0)} items</span>
                      <strong>{money(order.total)}</strong>
                    </summary>
                    <div className="order-detail">
                      <p><strong>Delivery:</strong> {order.customer.address} · {order.customer.phone}</p>
                      {order.customer.notes && (
                        <p><strong>Notes:</strong> {order.customer.notes}</p>
                      )}
                      <div className="order-items-list">
                        {order.items.map((item) => (
                          <div className="order-item-card" key={item.id}>
                            <div className="order-item-head">
                              <strong>{item.quantity} × {item.name}</strong>
                              <strong>{money(item.unitPrice * item.quantity)}</strong>
                            </div>
                            <p className="order-item-meta">
                              {item.size} · {item.preparation} · {item.foam} foam
                            </p>
                            <ul className="order-item-ingredients">
                              {item.ingredients.length > 0 ? (
                                item.ingredients.map((recipe) => {
                                  const ingredient = data.ingredients.find(
                                    (entry) => entry.id === recipe.ingredientId,
                                  );
                                  return (
                                    <li key={recipe.ingredientId}>
                                      {ingredient ? (
                                        <>
                                          <span>{ingredient.name}</span>
                                          <span>{recipe.quantity} {ingredient.unit}</span>
                                        </>
                                      ) : (
                                        <span>{recipe.ingredientId} ({recipe.quantity})</span>
                                      )}
                                    </li>
                                  );
                                })
                              ) : (
                                <li><span>Classic recipe</span></li>
                              )}
                            </ul>
                          </div>
                        ))}
                      </div>
                      <p className="order-totals-row">
                        Subtotal {money(order.subtotal)} · Delivery {order.delivery ? money(order.delivery) : "Complimentary"} · <strong>Total {money(order.total)}</strong>
                      </p>
                    </div>
                  </details>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === "data" && (
          <section className="admin-panel data-panel">
            <div className="admin-panel-head">
              <div>
                <p className="eyebrow">Data management</p>
                <h2>Backup and restore</h2>
              </div>
            </div>
            <div className="data-actions">
              <article>
                <span>Export</span>
                <h3>Download all app data</h3>
                <p>Includes the menu, ingredients, categories, cart and order history.</p>
                <Button onClick={exportData}>Export JSON</Button>
              </article>
              <article>
                <span>Import</span>
                <h3>Restore from a backup</h3>
                <p>Choose a Coffee Edit JSON file. Your current application data will be replaced.</p>
                <input ref={importRef} type="file" accept="application/json" hidden onChange={(event) => importData(event.target.files?.[0])} />
                <Button variant="secondary" onClick={() => importRef.current?.click()}>Import JSON</Button>
              </article>
              <article className="danger-zone">
                <span>Reset</span>
                <h3>Restore original defaults</h3>
                <p>Erases your changes, cart and order history, then restores the original menu.</p>
                <Button
                  variant="danger"
                  onClick={() => {
                    if (window.confirm("Reset all Coffee Edit data to its original state? This cannot be undone.")) {
                      updateData(() => makeDefaultData());
                    }
                  }}
                >
                  Reset application
                </Button>
              </article>
            </div>
          </section>
        )}
      </section>

      {coffeeForm && (
        <Modal title={coffeeForm.id ? "Edit premade coffee" : "Add premade coffee"} onClose={() => setCoffeeForm(null)}>
          <form className="form-stack" onSubmit={saveCoffee}>
            <div className="form-grid">
              <Field label="Coffee name"><input name="name" required defaultValue={coffeeForm.name} /></Field>
              <Field label="Coffee starting price (PKR)" hint="The price before optional ingredients or size upgrades."><input name="price" type="number" min="0" step="1" required defaultValue={coffeeForm.price || 0} /></Field>
            </div>
            <Field label="Description"><textarea name="description" rows={3} required defaultValue={coffeeForm.description} /></Field>
            <Field
              label="Coffee image"
              hint="Upload an image from your device, or paste a direct image link ending in .jpg, .png or .webp."
            >
              <div className="image-upload">
                <img
                  src={coffeeForm.image || HERO_IMAGE}
                  alt="Coffee preview"
                  onError={(event) => {
                    event.currentTarget.src = HERO_IMAGE;
                  }}
                />
                <div>
                  <input
                    key={coffeeForm.image || "empty-image"}
                    name="image"
                    type="text"
                    defaultValue={coffeeForm.image}
                    placeholder="https://example.com/coffee.jpg"
                  />
                  <label className="upload-button">
                    Upload image
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={async (event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        try {
                          const image = await prepareUploadedImage(file);
                          setCoffeeForm((current) => (current ? { ...current, image } : current));
                        } catch (error) {
                          window.alert(
                            error instanceof Error ? error.message : "The image could not be uploaded.",
                          );
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </Field>
            <Field label="Available sizes" hint="Separate values with commas."><input name="sizes" required defaultValue={(coffeeForm.sizes || ["Regular", "Large"]).join(", ")} /></Field>
            <fieldset className="recipe-picker">
              <legend>Recipe ingredients</legend>
              {data.ingredients.map((ingredient) => (
                <label key={ingredient.id}>
                  <input type="checkbox" name="recipe" value={ingredient.id} defaultChecked={coffeeForm.recipe?.some((item) => item.ingredientId === ingredient.id)} />
                  <span>{ingredient.name}</span>
                </label>
              ))}
            </fieldset>
            <label className="switch-row"><input type="checkbox" name="available" defaultChecked={coffeeForm.available !== false} /><span>Available to customers</span></label>
            <div className="modal-actions"><Button variant="ghost" onClick={() => setCoffeeForm(null)}>Cancel</Button><Button type="submit">Save coffee</Button></div>
          </form>
        </Modal>
      )}

      {ingredientForm && (
        <Modal title={ingredientForm.id ? "Edit ingredient" : "Add ingredient"} onClose={() => setIngredientForm(null)}>
          <form className="form-stack" onSubmit={saveIngredient}>
            <Field label="Ingredient name"><input name="name" required defaultValue={ingredientForm.name} placeholder="Hazelnut Syrup" /></Field>
            <div className="form-grid">
              <Field label="Category">
                <select name="categoryId" required defaultValue={ingredientForm.categoryId || data.categories[0]?.id}>
                  {data.categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}
                </select>
              </Field>
              <Field label="Pricing unit">
                <select name="unit" defaultValue={ingredientForm.unit || "serving"}>
                  {["gram", "ml", "pump", "shot", "serving", "fixed"].map((unit) => <option key={unit}>{unit}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Price per unit (PKR)"><input name="price" type="number" min="0" step="0.01" required defaultValue={ingredientForm.price || 0} /></Field>
            <label className="switch-row"><input type="checkbox" name="available" defaultChecked={ingredientForm.available !== false} /><span>Enabled in customer builder</span></label>
            <div className="modal-actions"><Button variant="ghost" onClick={() => setIngredientForm(null)}>Cancel</Button><Button type="submit">Save ingredient</Button></div>
          </form>
        </Modal>
      )}

      {categoryForm && (
        <Modal title={categoryForm.id ? "Rename category" : "Add category"} onClose={() => setCategoryForm(null)}>
          <form className="form-stack" onSubmit={saveCategory}>
            <Field label="Category name"><input name="name" required defaultValue={categoryForm.name} placeholder="Seasonal Flavors" /></Field>
            <p className="form-note">New categories appear in both ingredient management and the customer builder automatically.</p>
            <div className="modal-actions"><Button variant="ghost" onClick={() => setCategoryForm(null)}>Cancel</Button><Button type="submit">Save category</Button></div>
          </form>
        </Modal>
      )}
    </main>
  );
}

export default function App() {
  const [data, setData] = useState<AppData>(loadData);
  const [page, setPage] = useState<Page>(routeFromHash);
  const [seedCoffee, setSeedCoffee] = useState<Coffee | null>(null);
  const [editingCartItem, setEditingCartItem] = useState<CartItem | null>(null);
  const [toast, setToast] = useState("");
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  useEffect(() => {
    const onHash = () => setPage(routeFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (!window.location.hash) window.history.replaceState(null, "", "#/home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [page]);

  const updateData = (updater: (current: AppData) => AppData) => setData((current) => updater(current));
  const navigate = (next: Page) => {
    window.location.hash = `/${next}`;
    setPage(next);
  };
  const addToCart = (item: CartItem) => {
    updateData((current) => ({ ...current, cart: [...current.cart, item] }));
    setToast(`${item.name} added to your cart`);
    window.setTimeout(() => setToast(""), 2400);
  };
  const saveCartEdit = (updated: CartItem) => {
    updateData((current) => ({
      ...current,
      cart: current.cart.map((item) => (item.id === updated.id ? updated : item)),
    }));
    setEditingCartItem(null);
    setToast(`${updated.name} updated in your cart`);
    window.setTimeout(() => setToast(""), 2400);
    navigate("cart");
  };
  const editCartItem = (item: CartItem) => {
    setSeedCoffee(null);
    setEditingCartItem(item);
    navigate("builder");
  };
  const addPremade = (coffee: Coffee) => {
    const size = coffee.sizes[0] || "Regular";
    const pricing = calculatePrice(coffee.price, coffee.recipe, data.ingredients, size);
    addToCart({
      id: uid("cart"),
      name: coffee.name,
      size,
      preparation: /iced|cold/i.test(coffee.name) ? "Iced" : "Hot",
      foam: "Silky",
      basePrice: coffee.price,
      ingredients: coffee.recipe,
      unitPrice: pricing.total,
      quantity: 1,
    });
  };
  const customize = (coffee: Coffee) => {
    setEditingCartItem(null);
    setSeedCoffee(coffee);
    navigate("builder");
  };


  const availableCoffees = useMemo(() => data.coffees.filter((coffee) => coffee.available), [data.coffees]);
  const cartCount = data.cart.reduce((sum, item) => sum + item.quantity, 0);
  const nav: Array<[Page, string]> = [["home", "Home"], ["builder", "Customize"], ["coffees", "Premade"], ["cart", "Cart"]];

  return (
    <div className="app">
      <header className={`site-header${scrolled ? " scrolled" : ""}`}>
        <button className="brand" onClick={() => navigate("home")}>
          <img
            className="brand-logo"
            src="/logo.png"
            alt="Coffee Edit Logo"
          />
          <span><strong>THE COFFEE EDIT</strong><small>COFFEE THAT FITS YOU</small></span>
        </button>

        <nav className="main-nav">
          {nav.map(([value, label]) => (
            <button className={page === value ? "active" : ""} key={value} onClick={() => navigate(value)}>
              {label}
              {value === "cart" && cartCount > 0 && <span className="cart-count">{cartCount}</span>}
            </button>
          ))}
        </nav>
        {/* <Button variant="secondary" onClick={() => navigate("admin")}>Admin Dashboard</Button> */}
      </header>

      {page === "home" && (
        <main>
          <section className="hero">
            <div className="hero-image"><img src={HERO_IMAGE} alt="Premium coffee selection" /></div>
            <div className="hero-overlay" />
            <div className="hero-content">
              <p className="eyebrow light">Coffee, edited by you</p>
              <h1>Your coffee.<br /><em>Your rules.</em></h1>
              <p>Build beyond the menu. Choose every bean, pour, pump and finish — with transparent pricing down to the last detail.</p>
              <div className="hero-actions">
                <Button onClick={() => { setEditingCartItem(null); setSeedCoffee(null); navigate("builder"); }}>Create your coffee</Button>
                <Button variant="ghost" onClick={() => navigate("coffees")}>Explore the house menu</Button>
              </div>
            </div>
            <div className="hero-facts">
              <div><strong>{data.ingredients.filter((item) => item.available).length}+</strong><span>ways to edit</span></div>
              <div><strong>100%</strong><span>transparent pricing</span></div>
              <div><strong>Fresh</strong><span>made your way</span></div>
            </div>
          </section>

          <section className="editorial-section">
            <div className="editorial-intro">
              <p className="eyebrow">The house selection</p>
              <h2>Familiar favorites,<br />ready for your edit.</h2>
              <p>Start with a barista-built recipe, enjoy it as designed, or make every detail your own.</p>
              <button className="text-link" onClick={() => navigate("coffees")}>View the complete menu →</button>
            </div>
            <div className="featured-grid">
              {availableCoffees.slice(0, 3).map((coffee) => (
                <CoffeeCard key={coffee.id} coffee={coffee} onAdd={addPremade} onCustomize={customize} />
              ))}
            </div>
          </section>

          <section className="how-section">
            <div>
              <p className="eyebrow light">A better way to order</p>
              <h2>Every cup starts with a choice.</h2>
            </div>
            <div className="how-grid">
              {[
                ["01", "Choose a foundation", "Begin with a house recipe or a clean canvas."],
                ["02", "Edit every detail", "Set grams, milliliters, pumps, shots and finishes."],
                ["03", "See the real price", "Your complete cost updates with every selection."],
              ].map(([number, title, copy]) => (
                <article key={number}><span>{number}</span><h3>{title}</h3><p>{copy}</p></article>
              ))}
            </div>
          </section>
        </main>
      )}

      {page === "coffees" && (
        <main className="page">
          <section className="page-heading menu-heading">
            <div><p className="eyebrow">The house menu</p><h1>Built beautifully.<br />Editable endlessly.</h1><p>All products here are managed live from the public Admin Dashboard.</p></div>
            <span className="menu-count">{availableCoffees.length}<small>available coffees</small></span>
          </section>
          <div className="coffee-grid">
            {availableCoffees.map((coffee) => <CoffeeCard key={coffee.id} coffee={coffee} onAdd={addPremade} onCustomize={customize} />)}
          </div>
        </main>
      )}

      {page === "builder" && (
        <Builder
          data={data}
          seedCoffee={seedCoffee}
          editingItem={editingCartItem}
          onAdd={addToCart}
          onSaveEdit={saveCartEdit}
          onCancelEdit={() => {
            setEditingCartItem(null);
            navigate("cart");
          }}
        />
      )}
      {page === "cart" && (
        <CartPage
          data={data}
          updateData={updateData}
          onContinue={() => navigate("coffees")}
          onEdit={editCartItem}
        />
      )}
      {page === "admin" && <Admin data={data} updateData={updateData} />}

      <footer className="site-footer">
        <div className="brand"><img className="brand-logo footer-logo" src="/logo_footer.png" alt="Coffee Edit Logo" /><span><strong>THE COFFEE EDIT</strong><small>YOUR COFFEE. YOUR RULES.</small></span></div>
        <p>Made around your taste, down to the last detail.</p>
        <button onClick={() => navigate("admin")}>Open Admin Dashboard</button>
      </footer>
      {toast && <div className="toast">{toast}<button onClick={() => navigate("cart")}>View cart</button></div>}
    </div>
  );
}
