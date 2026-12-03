export function staffAccount() {
  const token = uni.getStorageSync("staffToken");
  const account = uni.getStorageSync("staffAccount");
  if (!token || !account) {
    uni.redirectTo({ url: "/pages/admin/login" });
    return null;
  }
  return account;
}

export function staffName(account) {
  return account?.role === "admin"
    ? "总部运营"
    : account?.role === "manager"
      ? "门店店长"
      : "门店店员";
}
