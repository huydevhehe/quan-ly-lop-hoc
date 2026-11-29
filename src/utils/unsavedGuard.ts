// Co che canh bao chung khi co man hinh dang co thay doi CHUA LUU (vd bang diem nhap tay
// nhung chua bam "Luu diem") va nguoi dung chuyen sang tab/khu vuc khac trong app - tranh mat
// du lieu da go ma khong hay biet. Component so huu du lieu chua luu tu dang ky 1 ham kiem tra
// (tra ve true = cho phep roi, false = chan lai), noi dieu huong tab (App.tsx) goi confirmLeave()
// truoc khi doi activeTab.
let guardFn: (() => boolean) | null = null;

export function registerUnsavedGuard(fn: (() => boolean) | null) {
  guardFn = fn;
}

export function confirmLeave(): boolean {
  if (!guardFn) return true;
  return guardFn();
}
