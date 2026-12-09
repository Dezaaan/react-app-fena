import type { RouteConfig } from "./types";
import { ROUTES } from "./routes";
import { loginAction, loginLoader } from "@/features/auth/routes/login";
import { profileLoader } from "@/features/auth/routes/profile";
import { orderPageLoader } from "@/features/orders/loaders/orderPageLoader";
import { ordersPageLoader } from "@/features/orders/loaders/ordersPageLoader";
import { productsPageLoader } from "@/features/products/loaders/productsPageLoader";

const applicationRoutes = [
  {
    path: ROUTES.HOME,
    page: () => import("@/pages/Home/HomePage"),
    layout: "application",
    meta: {
      title: "Home",
      description: "Welcome to Fena.",
      navigation: {
        label: "Home",
        order: 1,
        placement: "nav",
        visible: true,
      },
    },
  },
  {
    path: ROUTES.PRODUCTS,
    page: () => import("@/pages/Products/ProductsPage"),
    loader: productsPageLoader,
    layout: "application",
    meta: {
      title: "Products",
      description: "Browse the products customers can order.",
      navigation: {
        label: "Products",
        order: 2,
        placement: "nav",
        visible: true,
      },
    },
  },
  {
    path: ROUTES.ORDERS,
    page: () => import("@/pages/Orders/OrdersPage"),
    loader: ordersPageLoader,
    layout: "application",
    meta: {
      title: "Orders",
      description:
        "Every customer's orders, newest first. Click one to see its details.",
      access: { type: "permission", permission: "orders.view" },
      navigation: {
        label: "Orders",
        order: 3,
        placement: "nav",
        visible: true,
      },
    },
  },
  {
    path: ROUTES.ABOUT,
    page: () => import("@/pages/About/AboutPage"),
    content: () => import("@/pages/About/about.content"),
    layout: "application",
    meta: {
      title: "About",
      description: "Learn more about our company.",
      navigation: {
        label: "About",
        order: 4,
        placement: "nav",
        visible: true,
      },
    },
  },
  {
    path: ROUTES.CONTACT,
    page: () => import("@/pages/Contact/ContactPage"),
    content: () => import("@/pages/Contact/contact.content"),
    layout: "application",
    meta: {
      title: "Contact",
      description: "Get in touch with us.",
      navigation: {
        label: "Contact",
        order: 5,
        placement: "nav",
        visible: true,
      },
    },
  },
  {
    path: ROUTES.CART,
    page: () => import("@/pages/Cart/CartPage"),
    layout: "application",
    meta: {
      title: "Cart",
      description: "The products chosen for the next order.",
      // Opened from the cart button in the header, so no menu link.
    },
  },
  {
    path: ROUTES.CHECKOUT,
    page: () => import("@/pages/Checkout/CheckoutPage"),
    layout: "application",
    meta: {
      title: "Checkout",
      description: "Choose a coupon and review the order before placing it.",
    },
  },
  {
    path: ROUTES.ORDER,
    page: () => import("@/pages/Order/OrderPage"),
    loader: orderPageLoader,
    layout: "application",
    meta: {
      title: "Order",
    },
  },
  {
    path: ROUTES.PROFILE,
    page: () => import("@/pages/Profile/ProfilePage"),
    loader: profileLoader,
    content: () => import("@/pages/Profile/profile.content"),
    layout: "application",
    meta: {
      title: "Profile",
      description: "Your account and what you can do.",
      navigation: {
        label: "Profile",
        order: 6,
        placement: "menu",
        visible: true,
      },
    },
  },
  {
    path: ROUTES.SETTINGS,
    page: () => import("@/pages/Settings/SettingsPage"),
    content: () => import("@/pages/Settings/settings.content"),
    layout: "application",
    meta: {
      title: "Settings",
      description: "Application settings.",
      navigation: {
        label: "Settings",
        order: 7,
        placement: "menu",
        visible: true,
      },
    },
  },
] satisfies RouteConfig[];

const standaloneRoutes = [
  {
    path: ROUTES.LOGIN,
    page: () => import("@/pages/Login/LoginPage"),
    loader: loginLoader,
    action: loginAction,
    layout: "standalone",
    meta: {
      title: "Login",
      description: "Please enter your credentials to log in.",
    },
  },
  {
    path: ROUTES.NOTFOUND,
    page: () => import("@/pages/NotFound/NotFoundPage"),
    layout: "standalone",
    meta: {
      title: "Page Not Found",
      description: "The page you are looking for does not exist.",
    },
  },
] satisfies RouteConfig[];

export const routeConfig: RouteConfig[] = [
  ...applicationRoutes,
  ...standaloneRoutes,
];
