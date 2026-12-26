// The position of this device, asked for on a click only. It never leaves the browser.

/** Worth offering another way in: nothing the page does can make the system answer. */
export const NO_POSITION = "浏览器没有给出位置。电脑通常靠 Wi-Fi 定位，请打开 Wi-Fi 和系统的定位服务后重试，或直接搜索地点。";

const ask = (options: PositionOptions) =>
  new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options));

/** A precise fix takes GPS or Wi-Fi. Failing that, a rough one is better than none. */
export async function devicePosition(): Promise<GeolocationCoordinates> {
  if (typeof navigator === "undefined" || !navigator.geolocation) throw new Error("此浏览器不支持定位。");
  if (typeof window !== "undefined" && window.isSecureContext === false) throw new Error("定位需要通过 HTTPS 访问本页面。");
  const refused = (error: unknown) => (error as GeolocationPositionError).code === 1;
  try {
    const precise = ask({ enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 });
    const position = await precise.catch((error) => {
      if (refused(error)) throw error;
      return ask({ enableHighAccuracy: false, timeout: 8_000, maximumAge: 600_000 });
    });
    return position.coords;
  } catch (error) {
    throw new Error(refused(error) ? "未获得定位权限，请在浏览器和系统设置中允许定位。" : NO_POSITION);
  }
}
