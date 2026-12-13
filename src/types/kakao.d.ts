// 카카오 지도 SDK 설명서 (공식 타입 파일이 없어서 햄하몽이 쓰는 기능만 직접 적어 둠)
// 참고: https://apis.map.kakao.com/web/documentation/

declare namespace kakao.maps {
  function load(callback: () => void): void;

  class LatLng {
    constructor(lat: number, lng: number);
    getLat(): number;
    getLng(): number;
  }

  class LatLngBounds {
    constructor();
    extend(latlng: LatLng): void;
  }

  class Map {
    constructor(container: HTMLElement, options: { center: LatLng; level?: number });
    setCenter(latlng: LatLng): void;
    panTo(latlng: LatLng): void; // 부드럽게 이동
    setLevel(level: number): void;
    getLevel(): number;
    setBounds(bounds: LatLngBounds, paddingTop?: number, paddingRight?: number, paddingBottom?: number, paddingLeft?: number): void;
    relayout(): void;
    addControl(control: ZoomControl, position: number): void;
  }

  class ZoomControl {
    constructor();
  }

  const ControlPosition: { RIGHT: number; TOPRIGHT: number };

  class CustomOverlay {
    constructor(options: {
      position: LatLng;
      content: HTMLElement | string;
      xAnchor?: number;
      yAnchor?: number;
      zIndex?: number;
      clickable?: boolean;
      map?: Map;
    });
    setMap(map: Map | null): void;
  }

  class Polyline {
    constructor(options: {
      path: LatLng[];
      strokeWeight?: number;
      strokeColor?: string;
      strokeOpacity?: number;
      strokeStyle?: string;
      map?: Map;
    });
    setMap(map: Map | null): void;
  }

  namespace services {
    const Status: { OK: string; ZERO_RESULT: string; ERROR: string };
    const SortBy: { ACCURACY: string; DISTANCE: string };

    type PlacesSearchResultItem = {
      id: string;
      place_name: string;
      category_group_code: string; // FD6 음식점, CE7 카페, AD5 숙박, AT4 관광명소 …
      address_name: string;
      road_address_name: string;
      x: string; // 경도
      y: string; // 위도
      place_url: string;
    };

    class Places {
      constructor();
      keywordSearch(
        keyword: string,
        callback: (result: PlacesSearchResultItem[], status: string) => void,
        options?: { location?: LatLng; radius?: number; sort?: string; size?: number; category_group_code?: string },
      ): void;
    }
  }
}
