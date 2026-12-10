export interface NavItem {
  href: string;
  label: string;
  key: "resources" | "practice" | "upload" | "me";
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "资料", key: "resources" },
  { href: "/practice", label: "刷题", key: "practice" },
  { href: "/upload", label: "上传", key: "upload" },
  { href: "/me", label: "我的", key: "me" },
];
