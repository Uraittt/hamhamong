"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import MapStatus from "@/components/map/MapStatus";
import { groupByDay, type MapViewProps } from "@/components/map/types";
import { loadKakaoMaps } from "@/lib/maps/loadKakao";
import { createPinElement, type MapPoint } from "@/lib/maps/pin";

// 카카오 지도 확대 단계: 숫자가 작을수록 가까이 (1~14)
const LEVEL_CITY = 7;
const LEVEL_WIDE = 13;
const LEVEL_ONE_PLACE = 4;

// 국내 여행용 카카오 지도
export default function KakaoMapView({ points, fallback, selectedId, onSelect }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<kakao.maps.Map | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const select = useEffectEvent((id: string) => onSelect(id));
  const getFallback = useEffectEvent(() => fallback);

  // 1) 지도 만들기 (처음 한 번)
  useEffect(() => {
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

  // 3) 모든 핀이 보이게 화면 맞추기 (위치가 바뀔 때만)
  const positionsKey = JSON.stringify(points.map((p) => [p.lat, p.lng]));
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    const positions: [number, number][] = JSON.parse(positionsKey);
    if (positions.length === 0) {
      const f = getFallback();
      map.setCenter(new kakao.maps.LatLng(f.center.lat, f.center.lng));
      map.setLevel(f.wide ? LEVEL_WIDE : LEVEL_CITY);
    } else if (positions.length === 1) {
      map.setCenter(new kakao.maps.LatLng(positions[0][0], positions[0][1]));
      map.setLevel(LEVEL_ONE_PLACE);
    } else {
      const bounds = new kakao.maps.LatLngBounds();
      positions.forEach(([lat, lng]) => bounds.extend(new kakao.maps.LatLng(lat, lng)));
      map.setBounds(bounds, 40, 40, 40, 40);
    }
  }, [status, positionsKey]);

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
