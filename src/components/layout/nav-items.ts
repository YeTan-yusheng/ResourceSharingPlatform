export interface NavItem {
  href: string;
  label: string;
  key: "resources" | "notes" | "upload" | "me";
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "资料", key: "resources" },
  { href: "/notes", label: "笔记", key: "notes" },
  { href: "/upload", label: "上传", key: "upload" },
  { href: "/me", label: "我的", key: "me" },
];
