"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import MapStatus from "@/components/map/MapStatus";
import {
  FOCUS_PAD,
  FOCUS_ZOOM_RANGE,
  corePositions,
  fitPositionsOf,
  fitPadding,
  focusFrame,
  groupByDay,
  kakaoLevelFor,
  zoomForFrame,
  type FocusFrame,
  type MapViewProps,
} from "@/components/map/types";
import { loadKakaoMaps } from "@/lib/maps/loadKakao";
import { createPinElement, type MapPoint } from "@/lib/maps/pin";

// 카카오 지도 확대 단계: 숫자가 작을수록 가까이 (1~14)
const LEVEL_CITY = 7;
const LEVEL_WIDE = 13;
const LEVEL_ONE_PLACE = 4;

/** 핀들이 보이게 지도 맞추기 (멀리 떨어진 곳은 빼고) (핀이 없으면 기본 위치) */
function fitKakaoMap(
  map: kakao.maps.Map,
  positions: [number, number][],
  fallback: MapViewProps["fallback"],
  padding: number,
) {
  // 확대 단계를 먼저 바꾸고 중심을 맞춤 (반대로 하면 확대하면서 중심이 밀릴 수 있어요)
  if (positions.length === 0) {
    map.setLevel(fallback.wide ? LEVEL_WIDE : LEVEL_CITY);
    map.setCenter(new kakao.maps.LatLng(fallback.center.lat, fallback.center.lng));
  } else if (positions.length === 1) {
    map.setLevel(LEVEL_ONE_PLACE);
    map.setCenter(new kakao.maps.LatLng(positions[0][0], positions[0][1]));
  } else {
    // 공항처럼 멀리 떨어진 곳은 빼고, 모여 있는 장소들이 꽉 차게
    const bounds = new kakao.maps.LatLngBounds();
    corePositions(positions).forEach(([lat, lng]) => bounds.extend(new kakao.maps.LatLng(lat, lng)));
    map.setBounds(bounds, padding, padding, padding, padding);
    // 장소들이 바로 붙어 있어도 너무 가까이 확대하지 않게
    if (map.getLevel() < LEVEL_ONE_PLACE) map.setLevel(LEVEL_ONE_PLACE);
  }
}

// 국내 여행용 카카오 지도
export default function KakaoMapView({ points, fallback, selectedId, focusId, onSelect }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<kakao.maps.Map | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const select = useEffectEvent((id: string) => onSelect(id));
  const getFallback = useEffectEvent(() => fallback);

  // 1) 지도 만들기 (처음 한 번)
  // 일정 화면은 다른 탭에 가면 숨겨졌다가 다시 보일 때 effect가 다시 돌아요(cacheComponents).
  // 그때 지도를 또 만들면 핀 없는 새 지도가 덮어써서, 이미 있으면 그대로 써요 (2026-12-14 HM 님: 지도에 표시가 안 됨)
  useEffect(() => {
    if (mapRef.current) return;
    let cancelled = false;
    loadKakaoMaps()
      .then(() => {
        if (cancelled || !containerRef.current) return;
        const f = getFallback();
        const map = new kakao.maps.Map(containerRef.current, {
          center: new kakao.maps.LatLng(f.center.lat, f.center.lng),
          level: f.wide ? LEVEL_WIDE : LEVEL_CITY,
        });
        map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
        mapRef.current = map;
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 2) 핀과 경로선 그리기
  const pointsKey = JSON.stringify(points);
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    const pts: MapPoint[] = JSON.parse(pointsKey);
    const lines: kakao.maps.Polyline[] = [];
    const pins: kakao.maps.CustomOverlay[] = [];

    for (const dayPoints of groupByDay(pts)) {
      if (dayPoints.length < 2) continue;
      lines.push(
        new kakao.maps.Polyline({
          map,
          path: dayPoints.map((p) => new kakao.maps.LatLng(p.lat, p.lng)),
          strokeColor: dayPoints[0].color,
          strokeOpacity: 0.85,
          strokeWeight: 3,
          strokeStyle: "solid",
        }),
      );
    }
    for (const p of pts) {
      const selected = p.id === selectedId;
      pins.push(
        new kakao.maps.CustomOverlay({
          map,
          position: new kakao.maps.LatLng(p.lat, p.lng),
          content: createPinElement(p, selected, () => select(p.id), false),
          clickable: true,
          zIndex: selected ? 1000 : p.number,
        }),
      );
    }

    return () => {
      lines.forEach((l) => l.setMap(null));
      pins.forEach((o) => o.setMap(null));
    };
  }, [status, pointsKey, selectedId]);

  // 3) 화면 맞추기
  // - 목록에서 보고 있는 장소가 있으면 그 핀을 가운데로, 앞·뒤 장소가 같이 보이게 확대 정도를 맞춤
  // - 없으면 모든 핀이 보이게
  // - 지도 칸 크기가 바뀔 때(접기/펼치기)도 다시 맞춤
  const positionsKey = JSON.stringify(fitPositionsOf(points));
  const focusKey = JSON.stringify(focusFrame(points, focusId));
  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (status !== "ready" || !map || !container) return;
    const positions: [number, number][] = JSON.parse(positionsKey);
    const frame: FocusFrame | null = JSON.parse(focusKey);
    const focus = frame?.center ?? null;

    const fallbackNow = getFallback();

    const place = (smooth: boolean) => {
      // 카카오 지도는 만들 때의 칸 크기를 기억해서, 크기가 바뀌면 중심이 어긋나요 → 다시 재기
      map.relayout();
      if (frame && focus) {
        const target = new kakao.maps.LatLng(focus[0], focus[1]);
        // 앞·뒤 장소 거리에 맞는 단계로 (가까우면 더 확대, 멀면 덜), 같으면 부드럽게 이동만
        const level = kakaoLevelFor(
          zoomForFrame(frame, container.clientWidth, FOCUS_PAD, FOCUS_ZOOM_RANGE),
        );
        if (map.getLevel() !== level) {
          map.setLevel(level);
          map.setCenter(target);
        } else if (smooth) map.panTo(target);
        else map.setCenter(target);
      } else {
        fitKakaoMap(map, positions, fallbackNow, fitPadding(container));
      }
    };
    place(true);
    // 칸 크기가 바뀔 때 (처음 관찰을 시작할 때 한 번 불리는 것은 건너뜀)
    let first = true;
    const observer = new ResizeObserver(() => {
      if (first) {
        first = false;
        return;
      }
      place(false);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [status, positionsKey, focusKey]);

  return (
    <>
      <div ref={containerRef} className="h-full w-full" />
      {status === "loading" && <MapStatus text="지도를 불러오는 중…" />}
      {status === "error" && (
        <MapStatus tone="error" text="카카오 지도를 불러오지 못했어요. 키와 JavaScript SDK 도메인 설정을 확인해 주세요." />
      )}
    </>
  );
}
