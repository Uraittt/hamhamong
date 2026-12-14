"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import MapStatus from "@/components/map/MapStatus";
import type { MapViewProps } from "@/components/map/types";
import { loadGoogleMaps, onGoogleAuthFailure } from "@/lib/maps/loadGoogle";
import { createPinElement, type MapPoint } from "@/lib/maps/pin";
import {
  FOCUS_PAD,
  FOCUS_ZOOM_RANGE,
  corePositions,
  fitPositionsOf,
  fitPadding,
  focusFrame,
  groupByDay,
  zoomForFrame,
  type FocusFrame,
} from "@/components/map/types";

// 장소가 하나뿐일 때의 확대 정도
const ONE_PLACE_ZOOM = 15;
// 여러 장소를 맞출 때 이보다 더 가까이 확대하지 않음 (장소들이 바로 붙어 있을 때)
const MAX_FIT_ZOOM = 15;

// 해외 여행용 구글 지도
export default function GoogleMapView({ points, fallback, selectedId, focusId, onSelect }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  // 아래 effect들이 매번 다시 실행되지 않도록 "최신 값만 읽는" 함수로 감쌈
  const select = useEffectEvent((id: string) => onSelect(id));
  const getFallback = useEffectEvent(() => fallback);

  // 1) 지도 만들기 (처음 한 번)
  // 일정 화면은 다른 탭에 가면 숨겨졌다가 다시 보일 때 effect가 다시 돌아요(cacheComponents).
  // 그때 지도를 또 만들면 핀 없는 새 지도가 덮어써서, 이미 있으면 그대로 써요 (2026-12-14 HM 님: 지도에 표시가 안 됨)
  useEffect(() => {
    const stopListening = onGoogleAuthFailure(() => setStatus("error"));
    if (mapRef.current) return stopListening;
    let cancelled = false;
    loadGoogleMaps()
      .then(() => google.maps.importLibrary("maps"))
      .then(() => {
        if (cancelled || !containerRef.current) return;
        const f = getFallback();
        mapRef.current = new google.maps.Map(containerRef.current, {
          center: f.center,
          zoom: f.wide ? 3 : 12,
          // 번호 핀(고급 마커)을 쓰려면 지도 ID가 필요. 구글이 제공하는 시험용 ID 사용
          mapId: "DEMO_MAP_ID",
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: "cooperative", // 한 손가락은 화면 스크롤, 두 손가락으로 지도 이동
          clickableIcons: false,
        });
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
      stopListening();
    };
  }, []);

  // 2) 핀과 경로선 그리기 (장소나 선택이 바뀔 때마다)
  const pointsKey = JSON.stringify(points);
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    const pts: MapPoint[] = JSON.parse(pointsKey);
    const markers: google.maps.marker.AdvancedMarkerElement[] = [];
    const lines: google.maps.Polyline[] = [];
    let cancelled = false;

    google.maps.importLibrary("marker").then((lib) => {
      if (cancelled) return;
      const { AdvancedMarkerElement } = lib as google.maps.MarkerLibrary;
      // 같은 Day 장소들을 순서대로 직선 연결
      for (const dayPoints of groupByDay(pts)) {
        if (dayPoints.length < 2) continue;
        lines.push(
          new google.maps.Polyline({
            map,
            path: dayPoints.map((p) => ({ lat: p.lat, lng: p.lng })),
            strokeColor: dayPoints[0].color,
            strokeOpacity: 0.85,
            strokeWeight: 3,
            clickable: false, // 선이 핀 클릭을 가로채지 않도록
          }),
        );
      }
      for (const p of pts) {
        const selected = p.id === selectedId;
        const marker = new AdvancedMarkerElement({
          map,
          position: { lat: p.lat, lng: p.lng },
          // 탭은 핀 안쪽 클릭 + 아래 gmp-click 두 곳에서 받음 (한쪽이 빠져도 동작하게)
          content: createPinElement(p, selected, () => select(p.id), true),
          zIndex: selected ? 1000 : p.number,
          title: p.name,
          gmpClickable: true,
        });
        marker.addEventListener("gmp-click", () => select(p.id));
        markers.push(marker);
      }
    });

    return () => {
      cancelled = true;
      markers.forEach((m) => (m.map = null));
      lines.forEach((l) => l.setMap(null));
    };
  }, [status, pointsKey, selectedId]);

  // 3) 화면 맞추기
  // - 목록에서 보고 있는 장소가 있으면 그 핀을 가운데로, 앞·뒤 장소가 같이 보이게 확대 정도를 맞춤
  // - 없으면 핀들이 보이게 (다른 장소들과 10km 넘게 떨어진 곳은 빼고 맞춤)
  // - 지도 칸 크기가 바뀌면(접기/펼치기) 다시 맞춤
  // 핀을 눌렀을 때는 화면이 움직이지 않아요 (selectedId는 여기 안 씀)
  const positionsKey = JSON.stringify(fitPositionsOf(points));
  const focusKey = JSON.stringify(focusFrame(points, focusId));
  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (status !== "ready" || !map || !container) return;
    const positions: [number, number][] = JSON.parse(positionsKey);
    const frame: FocusFrame | null = JSON.parse(focusKey);
    const focus = frame?.center ?? null;
    const focusZoom = () =>
      frame ? zoomForFrame(frame, container.clientWidth, FOCUS_PAD, FOCUS_ZOOM_RANGE) : 0;

    const fitAll = () => {
      if (positions.length === 0) {
        const f = getFallback();
        map.setCenter(f.center);
        map.setZoom(f.wide ? 3 : 12);
      } else if (positions.length === 1) {
        map.setCenter({ lat: positions[0][0], lng: positions[0][1] });
        map.setZoom(ONE_PLACE_ZOOM);
      } else {
        // 공항처럼 멀리 떨어진 곳은 빼고, 모여 있는 장소들이 꽉 차게
        const bounds = new google.maps.LatLngBounds();
        corePositions(positions).forEach(([lat, lng]) => bounds.extend({ lat, lng }));
        map.fitBounds(bounds, fitPadding(container));
        google.maps.event.addListenerOnce(map, "idle", () => {
          if ((map.getZoom() ?? 0) > MAX_FIT_ZOOM) map.setZoom(MAX_FIT_ZOOM);
        });
      }
    };

    const followFocus = (smooth: boolean) => {
      if (!focus) return;
      // 보고 있는 장소를 가운데로, 앞·뒤 장소 거리에 맞는 확대 정도로 (같으면 부드럽게 이동만)
      const target = { lat: focus[0], lng: focus[1] };
      const zoom = focusZoom();
      container.dataset.focusZoom = String(zoom); // 자동 검사에서 확인용
      if (map.getZoom() !== zoom) {
        map.setZoom(zoom);
        map.setCenter(target);
      } else if (smooth) map.panTo(target);
      else map.setCenter(target);
    };

    if (focus) followFocus(true);
    else fitAll();

    // 칸 크기가 바뀔 때 (처음 관찰을 시작할 때 한 번 불리는 것은 건너뜀)
    let first = true;
    const observer = new ResizeObserver(() => {
      if (first) {
        first = false;
        return;
      }
      if (focus) followFocus(false);
      else fitAll();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [status, positionsKey, focusKey]);

  return (
    <>
      <div ref={containerRef} className="h-full w-full" />
      {status === "loading" && <MapStatus text="지도를 불러오는 중…" />}
      {status === "error" && (
        <MapStatus tone="error" text="구글 지도를 불러오지 못했어요. 키와 허용 도메인 설정을 확인해 주세요." />
      )}
    </>
  );
}
