// 장소 검색 (해외: 구글 Places / 국내: 카카오 키워드 검색)
// 화면에서는 어느 쪽이든 search → pick 두 단계로 똑같이 써요.

import type { PlaceCategory, WeeklyHours } from "@/types/trip";
import { fromGoogleHours } from "@/lib/hours";
import type { LatLng, MapProvider } from "@/lib/maps/config";
import { loadGoogleMaps } from "@/lib/maps/loadGoogle";
import { loadKakaoMaps } from "@/lib/maps/loadKakao";

/** 검색 목록의 한 줄 */
export type PlaceSuggestion = { id: string; name: string; address: string };

/** 골랐을 때 장소 양식에 채울 정보 */
export type PickedPlace = {
  name: string;
  address: string;
  lat: number;
  lng: number;
  mapUrl: string;
  category: PlaceCategory | null; // 추천 카테고리 (모르면 null)
  hours?: WeeklyHours; // 정기 영업시간 (구글만, 모르면 없음)
};

export type PlaceSearcher = {
  search(query: string): Promise<PlaceSuggestion[]>;
  pick(id: string): Promise<PickedPlace>;
};

const MAX_RESULTS = 8;

// ---------- 구글 ----------

// 구글 장소 종류 → 햄하몽 카테고리
function googleCategory(types: string[]): PlaceCategory | null {
  const has = (...names: string[]) => names.some((n) => types.includes(n));
  if (has("cafe", "coffee_shop", "tea_house")) return "카페";
  if (has("lodging", "hotel", "hostel", "resort_hotel", "guest_house", "motel")) return "숙소";
  if (has("restaurant", "food", "meal_takeaway", "bakery", "bar", "ramen_restaurant", "sushi_restaurant"))
    return "맛집";
  if (
    has(
      "shopping_mall",
      "department_store",
      "store",
      "clothing_store",
      "shoe_store",
      "book_store",
      "electronics_store",
      "jewelry_store",
      "supermarket",
      "grocery_store",
      "convenience_store",
      "market",
      "gift_shop",
      "drugstore",
    )
  )
    return "쇼핑";
  if (has("tourist_attraction", "museum", "park", "amusement_park", "zoo", "aquarium", "art_gallery", "point_of_interest"))
    return "관광";
  return null;
}

/** 검색 범위: 모든 장소 / 숙박 시설만 ([🏨 숙소] 버튼) */
export type SearchScope = "all" | "lodging";

async function createGoogleSearcher(center?: LatLng, scope: SearchScope = "all"): Promise<PlaceSearcher> {
  await loadGoogleMaps();
  const { AutocompleteSuggestion, AutocompleteSessionToken } = (await google.maps.importLibrary(
    "places",
  )) as google.maps.PlacesLibrary;

  // "세션 토큰": 글자를 치는 동안의 여러 요청을 한 번의 검색으로 묶어 요금을 아끼는 표
  let session = new AutocompleteSessionToken();
  const predictions = new Map<string, google.maps.places.PlacePrediction>();

  return {
    async search(query) {
      const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: query,
        sessionToken: session,
        language: "ko",
        // 여행 도시 근처 결과를 먼저 (반경 50km)
        ...(center ? { locationBias: { center, radius: 50000 } } : {}),
        // 숙소 찾기면 숙박 시설만 (호텔·호스텔·료칸 등은 모두 lodging 아래)
        ...(scope === "lodging" ? { includedPrimaryTypes: ["lodging"] } : {}),
      });
      predictions.clear();
      return suggestions
        .map((s) => s.placePrediction)
        .filter((p): p is google.maps.places.PlacePrediction => p !== null)
        .slice(0, MAX_RESULTS)
        .map((p) => {
          predictions.set(p.placeId, p);
          return {
            id: p.placeId,
            name: p.mainText?.text ?? p.text.text,
            address: p.secondaryText?.text ?? "",
          };
        });
    },
    async pick(id) {
      const prediction = predictions.get(id);
      if (!prediction) throw new Error("검색 결과를 다시 골라 주세요");
      const place = prediction.toPlace();
      // 위치·주소·종류 + 정기 영업시간 (영업시간은 비싼 등급이라 고를 때 한 번만 요청)
      await place.fetchFields({ fields: ["location", "formattedAddress", "types", "regularOpeningHours"] });
      session = new AutocompleteSessionToken(); // 한 번 고르면 검색 세션 끝
      const name = prediction.mainText?.text ?? prediction.text.text;
      const location = place.location;
      if (!location) throw new Error("이 장소의 위치를 찾지 못했어요");
      return {
        name,
        address: place.formattedAddress ?? "",
        lat: location.lat(),
        lng: location.lng(),
        // 지도 링크는 직접 만들어서 추가 요금 없이
        mapUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}&query_place_id=${id}`,
        category: googleCategory(place.types ?? []),
        hours: fromGoogleHours(place.regularOpeningHours),
      };
    },
  };
}

// ---------- 카카오 ----------

// 카카오 장소 분류 코드 → 햄하몽 카테고리
const KAKAO_CATEGORY: Record<string, PlaceCategory> = {
  FD6: "맛집", // 음식점
  CE7: "카페",
  AD5: "숙소", // 숙박
  AT4: "관광", // 관광명소
  CT1: "관광", // 문화시설
  MT1: "쇼핑", // 대형마트
  CS2: "쇼핑", // 편의점
};

async function createKakaoSearcher(center?: LatLng, scope: SearchScope = "all"): Promise<PlaceSearcher> {
  await loadKakaoMaps();
  const places = new kakao.maps.services.Places();
  const results = new Map<string, kakao.maps.services.PlacesSearchResultItem>();

  const keywordSearch = (query: string, nearby: boolean) =>
    new Promise<kakao.maps.services.PlacesSearchResultItem[]>((resolve, reject) => {
      places.keywordSearch(
        query,
        (data, status) => {
          if (status === kakao.maps.services.Status.OK) resolve(data);
          else if (status === kakao.maps.services.Status.ZERO_RESULT) resolve([]);
          else reject(new Error("카카오 장소 검색 실패"));
        },
        {
          size: MAX_RESULTS,
          // 숙소 찾기면 숙박(AD5)만
          ...(scope === "lodging" ? { category_group_code: "AD5" } : {}),
          // 여행 도시 반경 20km 안에서 먼저 찾기
          ...(nearby && center
            ? { location: new kakao.maps.LatLng(center.lat, center.lng), radius: 20000 }
            : {}),
        },
      );
    });

  // 띄어쓰기 무시하고 비교 ("협재 해수욕장" = "협재해수욕장")
  const squash = (s: string) => s.replace(/\s/g, "");

  return {
    async search(query) {
      // 근처(반경 20km)와 전국을 함께 찾아서 순서를 정함
      // ① 이름이 정확히 같은 곳 → ② 근처, 이름에 검색어 포함 → ③ 전국, 이름에 검색어 포함
      // → ④ 근처 나머지 → ⑤ 전국 나머지
      // (근처만 찾으면 시내에서 먼 명소가 빠지고, 전국만 찾으면 "카페"에 서울 가게가 나와서)
      const [nearby, nationwide] = await Promise.all([
        center ? keywordSearch(query, true) : Promise.resolve([]),
        keywordSearch(query, false),
      ]);
      const q = squash(query);
      const seen = new Set<string>();
      const ranked: { item: kakao.maps.services.PlacesSearchResultItem; score: number; index: number }[] = [];
      const add = (item: kakao.maps.services.PlacesSearchResultItem, score: number, index: number) => {
        if (seen.has(item.id)) return;
        seen.add(item.id);
        ranked.push({ item, score, index });
      };
      [...nearby, ...nationwide].forEach((item, i) => {
        if (squash(item.place_name) === q) add(item, 0, i);
      });
      nearby.forEach((item, i) => {
        if (squash(item.place_name).includes(q)) add(item, 1, i);
      });
      nationwide.forEach((item, i) => {
        if (squash(item.place_name).includes(q)) add(item, 2, i);
      });
      nearby.forEach((item, i) => add(item, 3, i));
      nationwide.forEach((item, i) => add(item, 4, i));
      const data = ranked
        .sort((a, b) => a.score - b.score || a.index - b.index)
        .slice(0, MAX_RESULTS)
        .map((r) => r.item);

      results.clear();
      return data.map((item) => {
        results.set(item.id, item);
        return { id: item.id, name: item.place_name, address: item.road_address_name || item.address_name };
      });
    },
    async pick(id) {
      const item = results.get(id);
      if (!item) throw new Error("검색 결과를 다시 골라 주세요");
      return {
        name: item.place_name,
        address: item.road_address_name || item.address_name,
        lat: Number(item.y),
        lng: Number(item.x),
        mapUrl: item.place_url.replace(/^http:/, "https:"),
        category: KAKAO_CATEGORY[item.category_group_code] ?? null,
      };
    },
  };
}

export function createPlaceSearcher(
  provider: MapProvider,
  center?: LatLng,
  scope: SearchScope = "all",
): Promise<PlaceSearcher> {
  return provider === "google" ? createGoogleSearcher(center, scope) : createKakaoSearcher(center, scope);
}
