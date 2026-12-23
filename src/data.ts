export type Unit = "gram" | "ml" | "pump" | "shot" | "serving" | "fixed";

export type Category = {
  id: string;
  name: string;
};

export type Ingredient = {
  id: string;
  categoryId: string;
  name: string;
  price: number;
  unit: Unit;
  available: boolean;
};

export type RecipeItem = {
  ingredientId: string;
  quantity: number;
};

export type StrengthLevel = {
  id: string;
  name: string;
  grams: number;
};

export type Coffee = {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  sizes: string[];
  recipe: RecipeItem[];
  available: boolean;
};

export type CartItem = {
  id: string;
  name: string;
  size: string;
  preparation: string;
  foam: string;
  basePrice: number;
  ingredients: RecipeItem[];
  unitPrice: number;
  quantity: number;
};

export type Order = {
  id: string;
  createdAt: string;
  customer: { name: string; phone: string; address: string; notes: string };
  items: CartItem[];
  subtotal: number;
  delivery: number;
  total: number;
  status: string;
};

export type AppData = {
  categories: Category[];
  ingredients: Ingredient[];
  coffees: Coffee[];
  strengthLevels: StrengthLevel[];
  cart: CartItem[];
  orders: Order[];
};

export const HERO_IMAGE = "/coffee-edit-hero.jpg";

const categories: Category[] = [
  { id: "beans", name: "Coffee Beans" },
  { id: "milk", name: "Milk" },
  { id: "cream", name: "Cream" },
  { id: "syrups", name: "Syrups" },
  { id: "sweeteners", name: "Sweeteners" },
  { id: "toppings", name: "Toppings" },
  { id: "shots", name: "Espresso Shots" },
  { id: "extras", name: "Additional Options" },
];

const ingredients: Ingredient[] = [
  { id: "arabica", categoryId: "beans", name: "Premium Arabica", price: 3, unit: "gram", available: true },
  { id: "robusta", categoryId: "beans", name: "Bold Robusta", price: 2, unit: "gram", available: true },
  { id: "house", categoryId: "beans", name: "House Blend", price: 2.5, unit: "gram", available: true },
  { id: "whole", categoryId: "milk", name: "Whole Milk", price: 0.18, unit: "ml", available: true },
  { id: "skim", categoryId: "milk", name: "Skim Milk", price: 0.16, unit: "ml", available: true },
  { id: "oat", categoryId: "milk", name: "Oat Milk", price: 0.32, unit: "ml", available: true },
  { id: "almond", categoryId: "milk", name: "Almond Milk", price: 0.35, unit: "ml", available: true },
  { id: "whipping", categoryId: "cream", name: "Whipping Cream", price: 0.45, unit: "ml", available: true },
  { id: "light-cream", categoryId: "cream", name: "Light Cream", price: 0.3, unit: "ml", available: true },
  { id: "vanilla", categoryId: "syrups", name: "Vanilla Syrup", price: 20, unit: "pump", available: true },
  { id: "caramel", categoryId: "syrups", name: "Caramel Syrup", price: 22, unit: "pump", available: true },
  { id: "hazelnut", categoryId: "syrups", name: "Hazelnut Syrup", price: 25, unit: "pump", available: true },
  { id: "chocolate", categoryId: "syrups", name: "Chocolate Syrup", price: 24, unit: "pump", available: true },
  { id: "sugar", categoryId: "sweeteners", name: "Cane Sugar", price: 5, unit: "serving", available: true },
  { id: "brown-sugar", categoryId: "sweeteners", name: "Brown Sugar", price: 8, unit: "serving", available: true },
  { id: "stevia", categoryId: "sweeteners", name: "Stevia", price: 12, unit: "serving", available: true },
  { id: "cinnamon", categoryId: "toppings", name: "Cinnamon Dust", price: 15, unit: "serving", available: true },
  { id: "cocoa", categoryId: "toppings", name: "Cocoa Dust", price: 18, unit: "serving", available: true },
  { id: "caramel-drizzle", categoryId: "toppings", name: "Caramel Drizzle", price: 30, unit: "serving", available: true },
  { id: "espresso", categoryId: "shots", name: "Classic Espresso Shot", price: 80, unit: "shot", available: true },
  { id: "ristretto", categoryId: "shots", name: "Ristretto Shot", price: 95, unit: "shot", available: true },
  { id: "decaf", categoryId: "extras", name: "Decaf Preparation", price: 25, unit: "fixed", available: true },
  { id: "extra-hot", categoryId: "extras", name: "Extra Hot", price: 0, unit: "fixed", available: true },
  { id: "whipped", categoryId: "extras", name: "Whipped Finish", price: 35, unit: "fixed", available: true },
];

const recipe = (...items: [string, number][]): RecipeItem[] =>
  items.map(([ingredientId, quantity]) => ({ ingredientId, quantity }));

export const defaultStrengthLevels: StrengthLevel[] = [
  { id: "smooth", name: "Smooth", grams: 14 },
  { id: "balanced", name: "Balanced", grams: 18 },
  { id: "bold", name: "Bold", grams: 22 },
  { id: "extra-bold", name: "Extra bold", grams: 26 },
];

const houseMenu: Omit<Coffee, "image">[] = [
  { id: "espresso-coffee", name: "Espresso", description: "A concentrated, aromatic classic with a lasting crema.", price: 220, sizes: ["Single", "Double"], recipe: recipe(["espresso", 1]), available: true },
  { id: "americano", name: "Americano", description: "Bold espresso lengthened with clean, hot water.", price: 280, sizes: ["Regular", "Large"], recipe: recipe(["espresso", 1]), available: true },
  { id: "cappuccino", name: "Cappuccino", description: "Equal parts espresso, steamed milk and cloud-like foam.", price: 390, sizes: ["Regular", "Large"], recipe: recipe(["espresso", 1], ["whole", 120]), available: true },
  { id: "latte", name: "Latte", description: "Silky steamed milk folded into rich espresso.", price: 410, sizes: ["Regular", "Large"], recipe: recipe(["espresso", 1], ["whole", 180]), available: true },
  { id: "vanilla-latte", name: "Vanilla Latte", description: "A smooth latte lifted with fragrant vanilla.", price: 460, sizes: ["Regular", "Large"], recipe: recipe(["espresso", 1], ["whole", 180], ["vanilla", 2]), available: true },
  { id: "caramel-macchiato", name: "Caramel Macchiato", description: "Layered espresso, milk and a generous caramel finish.", price: 490, sizes: ["Regular", "Large"], recipe: recipe(["espresso", 1], ["whole", 160], ["caramel", 2], ["caramel-drizzle", 1]), available: true },
  { id: "mocha", name: "Mocha", description: "Dark chocolate and espresso in a velvety milk base.", price: 480, sizes: ["Regular", "Large"], recipe: recipe(["espresso", 1], ["whole", 160], ["chocolate", 2], ["cocoa", 1]), available: true },
  { id: "flat-white", name: "Flat White", description: "Double ristretto with a thin layer of microfoam.", price: 440, sizes: ["Regular"], recipe: recipe(["ristretto", 2], ["whole", 130]), available: true },
  { id: "iced-latte", name: "Iced Latte", description: "Chilled espresso and milk poured over fresh ice.", price: 430, sizes: ["Regular", "Large"], recipe: recipe(["espresso", 1], ["whole", 180]), available: true },
  { id: "cold-brew", name: "Cold Brew", description: "Slow-steeped, naturally sweet and exceptionally smooth.", price: 420, sizes: ["Regular", "Large"], recipe: recipe(["house", 20]), available: true },
];

const housePhotos = new Map(
  houseMenu.map(({ id }) => [id, `/coffees/${id}.jpg`])
);

export const withHousePhoto = (coffee: Coffee): Coffee => {
  const photo = housePhotos.get(coffee.id);
  return photo && (!coffee.image || coffee.image === HERO_IMAGE) ? { ...coffee, image: photo } : coffee;
};

export const makeDefaultData = (): AppData => ({
  categories: categories.map((item) => ({ ...item })),
  ingredients: ingredients.map((item) => ({ ...item })),
  coffees: houseMenu.map((item) => withHousePhoto({ ...item, image: "", sizes: [...item.sizes], recipe: item.recipe.map((r) => ({ ...r })) })),
  strengthLevels: defaultStrengthLevels.map((item) => ({ ...item })),
  cart: [],
  orders: [],
});

export const money = (value: number) =>
  `Rs. ${Math.round(value).toLocaleString("en-PK")}`;

export const unitMoney = (value: number) =>
  `Rs. ${
    Number.isInteger(value)
      ? value.toLocaleString("en-PK")
      : value.toLocaleString("en-PK", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
  }`;

export const ingredientCost = (ingredient: Ingredient, quantity: number) =>
  ingredient.unit === "fixed" ? ingredient.price : ingredient.price * quantity;

export const calculatePrice = (
  basePrice: number,
  recipeItems: RecipeItem[],
  allIngredients: Ingredient[],
  size: string,
) => {
  const sizeCharge = /large|double/i.test(size) ? 70 : 0;
  const lines = recipeItems
    .map((item) => {
      const ingredient = allIngredients.find((entry) => entry.id === item.ingredientId);
      if (!ingredient) return null;
      return { ...item, ingredient, cost: ingredientCost(ingredient, item.quantity) };
    })
    .filter(Boolean) as Array<RecipeItem & { ingredient: Ingredient; cost: number }>;
  return {
    lines,
    sizeCharge,
    total: basePrice + sizeCharge + lines.reduce((sum, line) => sum + line.cost, 0),
  };
};
