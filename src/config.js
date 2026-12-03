// 正式微信小程序发布前，将此处改为已备案的 HTTPS API 域名。
export const MP_API_BASE = __API_BASE__;
export const BRAND_NAME = "小室里 BeautéHouse";

// 原生 switch 的选中色只能传色值字符串（H5 与微信端都把 color 写成内联
// background-color，CSS 变量在端上组件内不一定继承），故与 palette.scss
// 的 --color-primary（炭黑 #292524）保持同一数值，页面统一引用此常量。
export const SWITCH_COLOR = "#292524";

// 原生弹窗 uni.showModal 的 confirmColor 同样只接受色值字符串，
// 与 palette.scss 的 --color-danger 保持一致。
export const DANGER_COLOR = "#a25348";
