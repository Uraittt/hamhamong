// 지도 위 번호 핀 모양 (구글·카카오 지도가 함께 씀)
// 지도 라이브러리가 직접 그리는 부분이라 Tailwind 대신 style로 꾸밈

export type MapPoint = {
  id: string;
  name: string;
  day: number;
  number: number; // 그날의 순서 번호
  lat: number;
  lng: number;
  color: string;
};

const FONT = "-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif";

/**
 * 동그라미 번호 핀 (+ 선택되면 아래에 이름표)
 * anchorBottom: 구글 지도는 핀의 "아래 끝"을 좌표에 맞추므로, 동그라미 중심이 좌표에 오도록 반만큼 내림
 */
export function createPinElement(
  point: MapPoint,
  selected: boolean,
  onTap: () => void,
  anchorBottom: boolean,
): HTMLElement {
  const size = selected ? 34 : 28;
  const wrap = document.createElement("div");
  wrap.style.cssText = `position:relative;width:${size}px;height:${size}px;cursor:pointer;${
    anchorBottom ? "transform:translateY(50%);" : ""
  }`;

  // 구글 핀(anchorBottom)은 핀 자체가 버튼 역할을 하므로 안쪽은 그림(div)으로.
  // 안에 버튼을 또 넣으면 구글이 마우스 클릭 신호를 보내지 않아요.
  const circle = document.createElement(anchorBottom ? "div" : "button");
  if (circle instanceof HTMLButtonElement) circle.type = "button";
  circle.textContent = String(point.number);
  circle.setAttribute("aria-label", `Day ${point.day} ${point.number}번 ${point.name}`);
  circle.style.cssText =
    `width:100%;height:100%;border-radius:9999px;background:${point.color};color:#fff;` +
    `font:700 ${selected ? 15 : 13}px/1 ${FONT};border:2px solid #fff;` +
    "box-shadow:0 2px 6px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;";
  wrap.appendChild(circle);

  if (selected) {
    const label = document.createElement("div");
    label.textContent = point.name;
    label.style.cssText =
      "position:absolute;top:calc(100% + 4px);left:50%;transform:translateX(-50%);" +
      "max-width:160px;padding:4px 8px;border-radius:8px;background:#fff;color:#1f2933;" +
      `font:600 12px/1.3 ${FONT};box-shadow:0 2px 6px rgba(0,0,0,.2);` +
      "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;";
    wrap.appendChild(label);
  }

  // 핀 탭 처리
  // - 카카오: 지도까지 클릭이 전달되지 않게 막음
  // - 구글: 구글의 gmp-click 신호가 가끔 안 와서 여기서도 한 번 더 받음.
  //   대신 막지는 않음 (막으면 gmp-click이 아예 안 옴). 두 번 불려도 결과는 같아요.
  wrap.addEventListener("click", (e) => {
    if (!anchorBottom) e.stopPropagation();
    onTap();
  });
  return wrap;
}
