import type { RecipeSlot } from "../../systems/cooking/prototype/index.js";
import type { NormalizedAlphaBounds } from "./plating-canvas-geometry.js";

export interface ResolvedBrothAsset {
  url: string;
  alphaBounds: NormalizedAlphaBounds;
}

export interface ResolvedNoodleSoupComposite {
  id: string;
  url: string;
  alphaBounds: NormalizedAlphaBounds;
  fitMode?: "liquid-surface" | "vessel-canvas";
  vesselCanvasScale?: number;
  vesselCanvasOffsetY?: number;
  geometryMask?: {
    assetId: string;
    url: string;
    alphaBounds: NormalizedAlphaBounds;
    fitMode?: "liquid-surface" | "vessel-canvas";
  };
}

const ivoryBowlLiquidGeometry = {
  assetId: "NSC003",
  url: new URL("../../../assets/food/noodle-soup-composites/nsc003-bwl019-bro001-ndl015-v1.png", import.meta.url).href,
  alphaBounds: { left: 63 / 1562, top: 105 / 1007, right: 1505 / 1562, bottom: 902 / 1007 },
} as const;

const shallowPlateLiquidGeometry = {
  assetId: "NSC002",
  url: new URL("../../../assets/food/noodle-soup-composites/nsc002-bwl023-bro001-ndl015-v1.png", import.meta.url).href,
  alphaBounds: { left: 77 / 1562, top: 152 / 1007, right: 1487 / 1562, bottom: 896 / 1007 },
} as const;

const blackGlazeLiquidGeometry = {
  assetId: "NSC011",
  url: new URL("../../../assets/food/noodle-soup-composites/nsc011-bwl021-bro001-ndl015-v1.png", import.meta.url).href,
  alphaBounds: { left: 65 / 1562, top: 184 / 1007, right: 1498 / 1562, bottom: 856 / 1007 },
} as const;

const noodleSoupComposites: Readonly<Record<string, ResolvedNoodleSoupComposite>> = {
  "vessel.tamba_ware_bowl|BRO001|NDL002": {
    id: "NSC075",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc075-bwl027-bro001-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 109 / 1562, top: 136 / 1007, right: 1470 / 1562, bottom: 864 / 1007 },
    geometryMask: {
      assetId: "NSC012",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 114 / 1562, top: 144 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    },
  },
  "vessel.tamba_ware_bowl|BRO005|NDL002": {
    id: "NSC072",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc072-bwl027-bro005-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 108 / 1562, top: 134 / 1007, right: 1471 / 1562, bottom: 868 / 1007 },
    geometryMask: {
      assetId: "NSC012",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 114 / 1562, top: 144 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    },
  },
  "vessel.tamba_ware_bowl|BRO006|NDL002": {
    id: "NSC073",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc073-bwl027-bro006-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 91 / 1562, top: 106 / 1007, right: 1476 / 1562, bottom: 873 / 1007 },
    geometryMask: {
      assetId: "NSC012",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 114 / 1562, top: 144 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    },
  },
  "vessel.tamba_ware_bowl|BRO007|NDL002": {
    id: "NSC074",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc074-bwl027-bro007-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 90 / 1562, top: 104 / 1007, right: 1482 / 1562, bottom: 875 / 1007 },
    geometryMask: {
      assetId: "NSC012",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 114 / 1562, top: 144 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    },
  },
  "vessel.black_glaze_bowl|BRO007|NDL002": {
    id: "NSC071",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc071-bwl021-bro007-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 47 / 1562, top: 127 / 1007, right: 1515 / 1562, bottom: 898 / 1007 },
    geometryMask: blackGlazeLiquidGeometry,
  },
  "vessel.black_glaze_bowl|BRO006|NDL002": {
    id: "NSC070",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc070-bwl021-bro006-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 47 / 1562, top: 128 / 1007, right: 1515 / 1562, bottom: 896 / 1007 },
    geometryMask: blackGlazeLiquidGeometry,
  },
  "vessel.black_glaze_bowl|BRO005|NDL002": {
    id: "NSC069",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc069-bwl021-bro005-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 55 / 1562, top: 150 / 1007, right: 1508 / 1562, bottom: 885 / 1007 },
    geometryMask: blackGlazeLiquidGeometry,
  },
  "vessel.ivory_bowl|BRO007|NDL002": {
    id: "NSC068",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc068-bwl019-bro007-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 54 / 1562, top: 75 / 1007, right: 1512 / 1562, bottom: 902 / 1007 },
    geometryMask: ivoryBowlLiquidGeometry,
  },
  "vessel.ivory_bowl|BRO006|NDL002": {
    id: "NSC067",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc067-bwl019-bro006-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 55 / 1562, top: 75 / 1007, right: 1512 / 1562, bottom: 900 / 1007 },
    geometryMask: ivoryBowlLiquidGeometry,
  },
  "vessel.ivory_bowl|BRO005|NDL002": {
    id: "NSC066",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc066-bwl019-bro005-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 54 / 1562, top: 74 / 1007, right: 1513 / 1562, bottom: 905 / 1007 },
    geometryMask: ivoryBowlLiquidGeometry,
  },
  "vessel.ivory_bowl|BRO004|NDL002": {
    id: "NSC065",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc065-bwl019-bro004-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 52 / 1562, top: 77 / 1007, right: 1511 / 1562, bottom: 899 / 1007 },
    geometryMask: ivoryBowlLiquidGeometry,
  },
  "vessel.black_glaze_bowl|BRO004|NDL002": {
    id: "NSC064",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc064-bwl021-bro004-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 53 / 1562, top: 150 / 1007, right: 1508 / 1562, bottom: 881 / 1007 },
    geometryMask: blackGlazeLiquidGeometry,
  },
  "vessel.french_soup_plate|BRO004|NDL002": {
    id: "NSC063",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc063-bwl023-bro004-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 77 / 1562, top: 142 / 1007, right: 1488 / 1562, bottom: 902 / 1007 },
    geometryMask: shallowPlateLiquidGeometry,
  },
  "vessel.tamba_ware_bowl|BRO004|NDL002": {
    id: "NSC062",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc062-bwl027-bro004-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 110 / 1562, top: 138 / 1007, right: 1469 / 1562, bottom: 862 / 1007 },
    geometryMask: {
      assetId: "NSC012",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 114 / 1562, top: 144 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    },
  },
  "vessel.tamba_ware_bowl|BRO003|NDL002": {
    id: "NSC061",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc061-bwl027-bro003-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 111 / 1562, top: 138 / 1007, right: 1471 / 1562, bottom: 861 / 1007 },
    geometryMask: {
      assetId: "NSC012",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 114 / 1562, top: 144 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    },
  },
  "vessel.black_glaze_bowl|BRO003|NDL002": {
    id: "NSC060",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc060-bwl021-bro003-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 64 / 1562, top: 170 / 1007, right: 1498 / 1562, bottom: 866 / 1007 },
    geometryMask: blackGlazeLiquidGeometry,
  },
  "vessel.french_soup_plate|BRO003|NDL002": {
    id: "NSC059",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc059-bwl023-bro003-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 68 / 1562, top: 126 / 1007, right: 1492 / 1562, bottom: 888 / 1007 },
    geometryMask: shallowPlateLiquidGeometry,
  },
  "vessel.ivory_bowl|BRO003|NDL002": {
    id: "NSC058",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc058-bwl019-bro003-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 61 / 1562, top: 81 / 1007, right: 1502 / 1562, bottom: 914 / 1007 },
    geometryMask: ivoryBowlLiquidGeometry,
  },
  "vessel.indigo_bowl|BRO003|NDL002": {
    id: "NSC057",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc057-bwl017-bro003-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 24 / 1860, top: 129 / 845, right: 1823 / 1860, bottom: 728 / 845 },
    geometryMask: {
      assetId: "NSC027",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc027-bwl017-bro001-ndl015-v3.png", import.meta.url).href,
      alphaBounds: { left: 20 / 1860, top: 139 / 845, right: 1836 / 1860, bottom: 718 / 845 },
    },
  },
  "vessel.tamba_ware_bowl|BRO002|NDL002": {
    id: "NSC056",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc056-bwl027-bro002-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 111 / 1562, top: 139 / 1007, right: 1468 / 1562, bottom: 863 / 1007 },
    geometryMask: {
      assetId: "NSC012",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 114 / 1562, top: 144 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    },
  },
  "vessel.black_glaze_bowl|BRO002|NDL002": {
    id: "NSC055",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc055-bwl021-bro002-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 63 / 1562, top: 174 / 1007, right: 1500 / 1562, bottom: 862 / 1007 },
    geometryMask: blackGlazeLiquidGeometry,
  },
  "vessel.ivory_bowl|BRO002|NDL002": {
    id: "NSC054",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc054-bwl019-bro002-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 63 / 1562, top: 84 / 1007, right: 1504 / 1562, bottom: 911 / 1007 },
    geometryMask: ivoryBowlLiquidGeometry,
  },
  "vessel.french_soup_plate|BRO002|NDL002": {
    id: "NSC053",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc053-bwl023-bro002-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 79 / 1562, top: 145 / 1007, right: 1487 / 1562, bottom: 897 / 1007 },
    geometryMask: shallowPlateLiquidGeometry,
  },
  "vessel.french_soup_plate|BRO001|NDL002": {
    id: "NSC052",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc052-bwl023-bro001-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 79 / 1562, top: 141 / 1007, right: 1488 / 1562, bottom: 902 / 1007 },
    geometryMask: shallowPlateLiquidGeometry,
  },
  "vessel.black_glaze_bowl|BRO001|NDL002": {
    id: "NSC051",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc051-bwl021-bro001-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 63 / 1562, top: 174 / 1007, right: 1499 / 1562, bottom: 859 / 1007 },
    geometryMask: blackGlazeLiquidGeometry,
  },
  "vessel.ivory_bowl|BRO001|NDL002": {
    id: "NSC050",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc050-bwl019-bro001-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 62 / 1562, top: 99 / 1007, right: 1501 / 1562, bottom: 908 / 1007 },
    geometryMask: ivoryBowlLiquidGeometry,
  },
  "vessel.indigo_bowl|BRO002|NDL002": {
    id: "NSC049",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc049-bwl017-bro002-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 22 / 1860, top: 129 / 845, right: 1835 / 1860, bottom: 723 / 845 },
    geometryMask: {
      assetId: "NSC027",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc027-bwl017-bro001-ndl015-v3.png", import.meta.url).href,
      alphaBounds: { left: 20 / 1860, top: 139 / 845, right: 1836 / 1860, bottom: 718 / 845 },
    },
  },
  "vessel.indigo_bowl|BRO001|NDL002": {
    id: "NSC048",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc048-bwl017-bro001-ndl002-v1.png", import.meta.url).href,
    alphaBounds: { left: 20 / 1860, top: 135 / 845, right: 1839 / 1860, bottom: 720 / 845 },
  },
  "vessel.indigo_bowl|BRO001|NDL015": {
    id: "NSC027",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc027-bwl017-bro001-ndl015-v3.png", import.meta.url).href,
    alphaBounds: { left: 20 / 1860, top: 139 / 845, right: 1836 / 1860, bottom: 718 / 845 },
  },
  "vessel.indigo_bowl|BRO002|NDL015": {
    id: "NSC028",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc028-bwl017-bro002-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 23 / 1860, top: 132 / 845, right: 1831 / 1860, bottom: 723 / 845 },
    geometryMask: {
      assetId: "NSC027",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc027-bwl017-bro001-ndl015-v3.png", import.meta.url).href,
      alphaBounds: { left: 20 / 1860, top: 139 / 845, right: 1836 / 1860, bottom: 718 / 845 },
    },
  },
  "vessel.indigo_bowl|BRO003|NDL015": {
    id: "NSC029",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc029-bwl017-bro003-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 22 / 1860, top: 132 / 845, right: 1835 / 1860, bottom: 721 / 845 },
    geometryMask: {
      assetId: "NSC027",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc027-bwl017-bro001-ndl015-v3.png", import.meta.url).href,
      alphaBounds: { left: 20 / 1860, top: 139 / 845, right: 1836 / 1860, bottom: 718 / 845 },
    },
  },
  "vessel.indigo_bowl|BRO004|NDL015": {
    id: "NSC031",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc031-bwl017-bro004-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 21 / 1860, top: 136 / 845, right: 1834 / 1860, bottom: 720 / 845 },
    geometryMask: {
      assetId: "NSC027",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc027-bwl017-bro001-ndl015-v3.png", import.meta.url).href,
      alphaBounds: { left: 20 / 1860, top: 139 / 845, right: 1836 / 1860, bottom: 718 / 845 },
    },
  },
  "vessel.indigo_bowl|BRO005|NDL015": {
    id: "NSC032",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc032-bwl017-bro005-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 22 / 1860, top: 133 / 846, right: 1827 / 1860, bottom: 721 / 846 },
    geometryMask: {
      assetId: "NSC027",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc027-bwl017-bro001-ndl015-v3.png", import.meta.url).href,
      alphaBounds: { left: 20 / 1860, top: 139 / 845, right: 1836 / 1860, bottom: 718 / 845 },
    },
  },
  "vessel.indigo_bowl|BRO006|NDL015": {
    id: "NSC030",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc030-bwl017-bro006-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 22 / 1860, top: 134 / 845, right: 1835 / 1860, bottom: 719 / 845 },
    geometryMask: {
      assetId: "NSC027",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc027-bwl017-bro001-ndl015-v3.png", import.meta.url).href,
      alphaBounds: { left: 20 / 1860, top: 139 / 845, right: 1836 / 1860, bottom: 718 / 845 },
    },
  },
  "vessel.indigo_bowl|BRO007|NDL015": {
    id: "NSC033",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc033-bwl017-bro007-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 21 / 1860, top: 133 / 845, right: 1823 / 1860, bottom: 720 / 845 },
    geometryMask: {
      assetId: "NSC027",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc027-bwl017-bro001-ndl015-v3.png", import.meta.url).href,
      alphaBounds: { left: 20 / 1860, top: 139 / 845, right: 1836 / 1860, bottom: 718 / 845 },
    },
  },
  "vessel.french_soup_plate|BRO001|NDL015": {
    id: "NSC002",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc002-bwl023-bro001-ndl015-v2.png", import.meta.url).href,
    alphaBounds: { left: 76 / 1562, top: 145 / 1007, right: 1487 / 1562, bottom: 897 / 1007 },
    geometryMask: shallowPlateLiquidGeometry,
  },
  "vessel.french_soup_plate|BRO002|NDL015": {
    id: "NSC020",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc020-bwl023-bro002-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 79 / 1562, top: 141 / 1007, right: 1485 / 1562, bottom: 902 / 1007 },
    geometryMask: shallowPlateLiquidGeometry,
  },
  "vessel.french_soup_plate|BRO006|NDL015": {
    id: "NSC021",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc021-bwl023-bro006-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 76 / 1562, top: 141 / 1007, right: 1489 / 1562, bottom: 900 / 1007 },
    geometryMask: shallowPlateLiquidGeometry,
  },
  "vessel.french_soup_plate|BRO003|NDL015": {
    id: "NSC022",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc022-bwl023-bro003-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 70 / 1562, top: 126 / 1007, right: 1490 / 1562, bottom: 887 / 1007 },
    geometryMask: shallowPlateLiquidGeometry,
  },
  "vessel.french_soup_plate|BRO007|NDL015": {
    id: "NSC034",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc034-bwl023-bro007-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 77 / 1562, top: 144 / 1007, right: 1488 / 1562, bottom: 898 / 1007 },
    geometryMask: shallowPlateLiquidGeometry,
  },
  "vessel.french_soup_plate|BRO004|NDL015": {
    id: "NSC035",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc035-bwl023-bro004-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 76 / 1562, top: 144 / 1007, right: 1486 / 1562, bottom: 898 / 1007 },
    geometryMask: shallowPlateLiquidGeometry,
  },
  "vessel.french_soup_plate|BRO005|NDL015": {
    id: "NSC036",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc036-bwl023-bro005-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 75 / 1562, top: 143 / 1007, right: 1489 / 1562, bottom: 899 / 1007 },
    geometryMask: shallowPlateLiquidGeometry,
  },
  "vessel.ivory_bowl|BRO001|NDL015": {
    id: "NSC003",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc003-bwl019-bro001-ndl015-v2.png", import.meta.url).href,
    alphaBounds: { left: 63 / 1562, top: 102 / 1007, right: 1502 / 1562, bottom: 906 / 1007 },
    geometryMask: ivoryBowlLiquidGeometry,
  },
  "vessel.ivory_bowl|BRO002|NDL015": {
    id: "NSC005",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc005-bwl019-bro002-ndl015-v2.png", import.meta.url).href,
    alphaBounds: { left: 63 / 1562, top: 92 / 1007, right: 1505 / 1562, bottom: 910 / 1007 },
    geometryMask: ivoryBowlLiquidGeometry,
  },
  "vessel.ivory_bowl|BRO003|NDL015": {
    id: "NSC006",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc006-bwl019-bro003-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 62 / 1562, top: 82 / 1007, right: 1500 / 1562, bottom: 911 / 1007 },
    geometryMask: ivoryBowlLiquidGeometry,
  },
  "vessel.ivory_bowl|BRO004|NDL015": {
    id: "NSC007",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc007-bwl019-bro004-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 63 / 1562, top: 99 / 1007, right: 1501 / 1562, bottom: 900 / 1007 },
    geometryMask: ivoryBowlLiquidGeometry,
  },
  "vessel.ivory_bowl|BRO005|NDL015": {
    id: "NSC008",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc008-bwl019-bro005-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 62 / 1562, top: 87 / 1007, right: 1504 / 1562, bottom: 904 / 1007 },
    geometryMask: ivoryBowlLiquidGeometry,
  },
  "vessel.ivory_bowl|BRO006|NDL015": {
    id: "NSC009",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc009-bwl019-bro006-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 60 / 1562, top: 82 / 1007, right: 1514 / 1562, bottom: 904 / 1007 },
    geometryMask: ivoryBowlLiquidGeometry,
  },
  "vessel.ivory_bowl|BRO007|NDL015": {
    id: "NSC010",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc010-bwl019-bro007-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 64 / 1562, top: 101 / 1007, right: 1502 / 1562, bottom: 906 / 1007 },
    geometryMask: ivoryBowlLiquidGeometry,
  },
  "vessel.black_glaze_bowl|BRO001|NDL015": {
    id: "NSC011",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc011-bwl021-bro001-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 65 / 1562, top: 184 / 1007, right: 1498 / 1562, bottom: 856 / 1007 },
  },
  "vessel.black_glaze_bowl|BRO002|NDL015": {
    id: "NSC016",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc016-bwl021-bro002-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 64 / 1562, top: 177 / 1007, right: 1499 / 1562, bottom: 859 / 1007 },
    geometryMask: blackGlazeLiquidGeometry,
  },
  "vessel.black_glaze_bowl|BRO006|NDL015": {
    id: "NSC026",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc026-bwl021-bro006-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 63 / 1561, top: 174 / 1008, right: 1500 / 1561, bottom: 861 / 1008 },
    geometryMask: blackGlazeLiquidGeometry,
  },
  "vessel.black_glaze_bowl|BRO004|NDL015": {
    id: "NSC038",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc038-bwl021-bro004-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 65 / 1562, top: 182 / 1007, right: 1498 / 1562, bottom: 859 / 1007 },
    geometryMask: blackGlazeLiquidGeometry,
  },
  "vessel.black_glaze_bowl|BRO005|NDL015": {
    id: "NSC041",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc041-bwl021-bro005-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 65 / 1562, top: 181 / 1007, right: 1498 / 1562, bottom: 858 / 1007 },
    geometryMask: blackGlazeLiquidGeometry,
  },
  "vessel.tamba_ware_bowl|BRO001|NDL015": {
    id: "NSC012",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 114 / 1562, top: 144 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
  },
  "vessel.tamba_ware_bowl|BRO006|NDL015": {
    id: "NSC015",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc015-bwl027-bro006-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 113 / 1562, top: 143 / 1007, right: 1469 / 1562, bottom: 859 / 1007 },
    geometryMask: {
      assetId: "NSC012",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 114 / 1562, top: 144 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    },
  },
  "vessel.black_glaze_bowl|BRO003|NDL015": {
    id: "NSC042",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc042-bwl021-bro003-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 63 / 1562, top: 172 / 1007, right: 1500 / 1562, bottom: 863 / 1007 },
    geometryMask: {
      assetId: "NSC011",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc011-bwl021-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 65 / 1562, top: 184 / 1007, right: 1498 / 1562, bottom: 856 / 1007 },
    },
  },
  "vessel.black_glaze_bowl|BRO007|NDL015": {
    id: "NSC044",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc044-bwl021-bro007-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 65 / 1562, top: 170 / 1007, right: 1496 / 1562, bottom: 856 / 1007 },
    geometryMask: {
      assetId: "NSC011",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc011-bwl021-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 65 / 1562, top: 184 / 1007, right: 1498 / 1562, bottom: 856 / 1007 },
    },
  },
  "vessel.tamba_ware_bowl|BRO002|NDL015": {
    id: "NSC014",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc014-bwl027-bro002-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 114 / 1562, top: 142 / 1007, right: 1469 / 1562, bottom: 860 / 1007 },
    geometryMask: {
      assetId: "NSC012",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 114 / 1562, top: 144 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    },
  },
  "vessel.tamba_ware_bowl|BRO007|NDL015": {
    id: "NSC037",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc037-bwl027-bro007-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 114 / 1562, top: 143 / 1007, right: 1469 / 1562, bottom: 859 / 1007 },
    geometryMask: {
      assetId: "NSC012",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 114 / 1562, top: 144 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    },
  },
  "vessel.tamba_ware_bowl|BRO004|NDL015": {
    id: "NSC039",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc039-bwl027-bro004-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 112 / 1562, top: 141 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    geometryMask: {
      assetId: "NSC012",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 114 / 1562, top: 144 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    },
  },
  "vessel.tamba_ware_bowl|BRO005|NDL015": {
    id: "NSC040",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc040-bwl027-bro005-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 116 / 1562, top: 142 / 1007, right: 1467 / 1562, bottom: 859 / 1007 },
    geometryMask: {
      assetId: "NSC012",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 114 / 1562, top: 144 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    },
  },
  "vessel.tamba_ware_bowl|BRO003|NDL015": {
    id: "NSC043",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc043-bwl027-bro003-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 112 / 1562, top: 140 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    geometryMask: {
      assetId: "NSC012",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png", import.meta.url).href,
      alphaBounds: { left: 114 / 1562, top: 144 / 1007, right: 1468 / 1562, bottom: 858 / 1007 },
    },
  },
  "vessel.divided_platter|BRO001|NDL015": {
    id: "NSC004",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc004-bwl006-bro001-ndl015-v2.png", import.meta.url).href,
    alphaBounds: { left: 56 / 1254, top: 326 / 1254, right: 1228 / 1254, bottom: 1044 / 1254 },
    fitMode: "vessel-canvas",
    vesselCanvasScale: 0.92,
    vesselCanvasOffsetY: -0.024,
  },
  "vessel.divided_platter|BRO002|NDL015": {
    id: "NSC023",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc023-bwl006-bro002-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 56 / 1254, top: 323 / 1254, right: 1229 / 1254, bottom: 1045 / 1254 },
    fitMode: "vessel-canvas",
    vesselCanvasScale: 0.92,
    vesselCanvasOffsetY: -0.024,
    geometryMask: {
      assetId: "NSC004",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc004-bwl006-bro001-ndl015-v2.png", import.meta.url).href,
      alphaBounds: { left: 56 / 1254, top: 326 / 1254, right: 1228 / 1254, bottom: 1044 / 1254 },
      fitMode: "vessel-canvas",
    },
  },
  "vessel.divided_platter|BRO006|NDL015": {
    id: "NSC024",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc024-bwl006-bro006-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 53 / 1254, top: 324 / 1254, right: 1229 / 1254, bottom: 1046 / 1254 },
    fitMode: "vessel-canvas",
    vesselCanvasScale: 0.92,
    vesselCanvasOffsetY: -0.024,
    geometryMask: {
      assetId: "NSC004",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc004-bwl006-bro001-ndl015-v2.png", import.meta.url).href,
      alphaBounds: { left: 56 / 1254, top: 326 / 1254, right: 1228 / 1254, bottom: 1044 / 1254 },
      fitMode: "vessel-canvas",
    },
  },
  "vessel.divided_platter|BRO003|NDL015": {
    id: "NSC025",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc025-bwl006-bro003-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 56 / 1254, top: 325 / 1254, right: 1231 / 1254, bottom: 1045 / 1254 },
    fitMode: "vessel-canvas",
    vesselCanvasScale: 0.92,
    vesselCanvasOffsetY: -0.024,
    geometryMask: {
      assetId: "NSC004",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc004-bwl006-bro001-ndl015-v2.png", import.meta.url).href,
      alphaBounds: { left: 56 / 1254, top: 326 / 1254, right: 1228 / 1254, bottom: 1044 / 1254 },
      fitMode: "vessel-canvas",
    },
  },
  "vessel.divided_platter|BRO004|NDL015": {
    id: "NSC045",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc045-bwl006-bro004-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 41 / 1254, top: 351 / 1254, right: 1253 / 1254, bottom: 1097 / 1254 },
    fitMode: "vessel-canvas",
    vesselCanvasScale: 0.92,
    vesselCanvasOffsetY: -0.024,
    geometryMask: {
      assetId: "NSC004",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc004-bwl006-bro001-ndl015-v2.png", import.meta.url).href,
      alphaBounds: { left: 56 / 1254, top: 326 / 1254, right: 1228 / 1254, bottom: 1044 / 1254 },
      fitMode: "vessel-canvas",
    },
  },
  "vessel.divided_platter|BRO005|NDL015": {
    id: "NSC046",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc046-bwl006-bro005-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 41 / 1254, top: 368 / 1254, right: 1250 / 1254, bottom: 1129 / 1254 },
    fitMode: "vessel-canvas",
    vesselCanvasScale: 0.92,
    vesselCanvasOffsetY: -0.024,
    geometryMask: {
      assetId: "NSC004",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc004-bwl006-bro001-ndl015-v2.png", import.meta.url).href,
      alphaBounds: { left: 56 / 1254, top: 326 / 1254, right: 1228 / 1254, bottom: 1044 / 1254 },
      fitMode: "vessel-canvas",
    },
  },
  "vessel.divided_platter|BRO007|NDL015": {
    id: "NSC047",
    url: new URL("../../../assets/food/noodle-soup-composites/nsc047-bwl006-bro007-ndl015-v1.png", import.meta.url).href,
    alphaBounds: { left: 30 / 1254, top: 347 / 1254, right: 1249 / 1254, bottom: 1119 / 1254 },
    fitMode: "vessel-canvas",
    vesselCanvasScale: 0.92,
    vesselCanvasOffsetY: -0.024,
    geometryMask: {
      assetId: "NSC004",
      url: new URL("../../../assets/food/noodle-soup-composites/nsc004-bwl006-bro001-ndl015-v2.png", import.meta.url).href,
      alphaBounds: { left: 56 / 1254, top: 326 / 1254, right: 1228 / 1254, bottom: 1044 / 1254 },
      fitMode: "vessel-canvas",
    },
  },
};

/** Resolves only exact, produced combinations; unknown tuples never fall back to split artwork. */
export function resolveNoodleSoupComposite(vesselId: string, brothVisualAssetId: string, noodleVisualAssetId: string): ResolvedNoodleSoupComposite | undefined {
  return noodleSoupComposites[`${vesselId}|${brothVisualAssetId}|${noodleVisualAssetId}`];
}

const vesselLayerAssets: Readonly<Record<string, string>> = {
  BWL006: new URL("../../../assets/food/bowls/bwl006/bwl006-base.png", import.meta.url).href,
  BWL029: new URL("../../../assets/food/bowls/bwl006/bwl006-foreground-rim.png", import.meta.url).href,
  BWL007: new URL("../../../assets/food/bowls/bwl007/bwl007-base.png", import.meta.url).href,
  BWL030: new URL("../../../assets/food/bowls/bwl007/bwl007-foreground-rim.png", import.meta.url).href,
  BWL009: new URL("../../../assets/food/bowls/bwl009/bwl009-base.png", import.meta.url).href,
  BWL031: new URL("../../../assets/food/bowls/bwl010/bwl010-oblique-v1.png", import.meta.url).href,
  BWL015: new URL("../../../assets/food/bowls/bwl001/bowl-oblique-v6.png", import.meta.url).href,
  BWL016: new URL("../../../assets/food/bowls/bwl001/bwl001-foreground-oblique-v2.png", import.meta.url).href,
  BWL017: new URL("../../../assets/food/bowls/bwl001/bowl-oblique-v7.png", import.meta.url).href,
  BWL018: new URL("../../../assets/food/bowls/bwl001/bwl001-foreground-mask-oblique-v3.svg", import.meta.url).href,
  BWL019: new URL("../../../assets/food/bowls/bwl002/bwl002-oblique-v1.png", import.meta.url).href,
  BWL020: new URL("../../../assets/food/bowls/bwl002/bwl002-foreground-mask-oblique-v1.svg", import.meta.url).href,
  BWL021: new URL("../../../assets/food/bowls/bwl003/bwl003-oblique-v1.png", import.meta.url).href,
  BWL022: new URL("../../../assets/food/bowls/bwl003/bwl003-foreground-mask-oblique-v1.svg", import.meta.url).href,
  BWL023: new URL("../../../assets/food/bowls/bwl004/bwl004-oblique-v2.png", import.meta.url).href,
  BWL024: new URL("../../../assets/food/bowls/bwl004/bwl004-foreground-mask-oblique-v1.svg", import.meta.url).href,
  BWL025: new URL("../../../assets/food/bowls/bwl005/bwl005-oblique-v1.png", import.meta.url).href,
  BWL026: new URL("../../../assets/food/bowls/bwl005/bwl005-foreground-mask-oblique-v1.svg", import.meta.url).href,
  BWL027: new URL("../../../assets/food/bowls/bwl008/bwl008-oblique-v1.png", import.meta.url).href,
  BWL028: new URL("../../../assets/food/bowls/bwl008/bwl008-foreground-mask-oblique-v1.svg", import.meta.url).href,
};

const effectAssets: Readonly<Record<string, string>> = {
  FX001: new URL("../../../assets/effects/fx001/fx001-steam-strip.png", import.meta.url).href,
};

export function resolveEffectAsset(assetId: string): string | undefined {
  return effectAssets[assetId];
}

export function resolveVesselLayerAsset(assetId: string): string | undefined {
  return vesselLayerAssets[assetId];
}

const brothAssets: Readonly<Record<string, ResolvedBrothAsset>> = {
  BRO001: {
    url: new URL("../../../assets/food/broths/bro001-oblique-v5.png", import.meta.url).href,
    alphaBounds: { left: 9 / 1254, top: 236 / 1254, right: 1247 / 1254, bottom: 1068 / 1254 },
  },
  BRO002: {
    url: new URL("../../../assets/food/broths/bro002.png", import.meta.url).href,
    alphaBounds: { left: 13 / 1024, top: 9 / 1024, right: 1016 / 1024, bottom: 1016 / 1024 },
  },
  BRO003: {
    url: new URL("../../../assets/food/broths/bro003.png", import.meta.url).href,
    alphaBounds: { left: 0, top: 0, right: 1, bottom: 1 },
  },
  BRO004: {
    url: new URL("../../../assets/food/broths/bro004.png", import.meta.url).href,
    alphaBounds: { left: 4 / 1024, top: 0, right: 1, bottom: 1012 / 1024 },
  },
  BRO005: {
    url: new URL("../../../assets/food/broths/bro005.png", import.meta.url).href,
    alphaBounds: { left: 0, top: 0, right: 1, bottom: 1 },
  },
  BRO006: {
    url: new URL("../../../assets/food/broths/bro006.png", import.meta.url).href,
    alphaBounds: { left: 41 / 1024, top: 45 / 1024, right: 983 / 1024, bottom: 975 / 1024 },
  },
  BRO007: {
    url: new URL("../../../assets/food/broths/bro007.png", import.meta.url).href,
    alphaBounds: { left: 22 / 1024, top: 29 / 1024, right: 1003 / 1024, bottom: 998 / 1024 },
  },
  BRO008: {
    url: new URL("../../../assets/food/broths/bro008.png", import.meta.url).href,
    alphaBounds: { left: 37 / 1024, top: 44 / 1024, right: 992 / 1024, bottom: 980 / 1024 },
  },
};
// Manifest IDs for the registered oblique prototype derivative of BRO001.
const brothAssetAliases: Readonly<Record<string, ResolvedBrothAsset>> = {
  BRO009: brothAssets.BRO001!,
};

const noodleAssets: Readonly<Record<string, string>> = {
  // NDL001 remains on saved prototypes; resolve it to the orderly parallel-strand draft
  // without rewriting the player's saved recipe. Earlier oblique drafts remain addressable.
  NDL001: new URL("../../../assets/food/noodles/ndl001-oblique-v10.png", import.meta.url).href,
  NDL011: new URL("../../../assets/food/noodles/ndl001-oblique-v6.png", import.meta.url).href,
  NDL012: new URL("../../../assets/food/noodles/ndl001-oblique-v7.png", import.meta.url).href,
  NDL013: new URL("../../../assets/food/noodles/ndl001-oblique-v8.png", import.meta.url).href,
  NDL014: new URL("../../../assets/food/noodles/ndl001-oblique-v9.png", import.meta.url).href,
  NDL015: new URL("../../../assets/food/noodles/ndl001-oblique-v10.png", import.meta.url).href,
  NDL002: new URL("../../../assets/food/noodles/ndl002-oblique-v5.png", import.meta.url).href,
  NDL003: new URL("../../../assets/food/noodles/ndl003-oblique-v5.png", import.meta.url).href,
  NDL004: new URL("../../../assets/food/noodles/ndl004-oblique-v5.png", import.meta.url).href,
  NDL005: new URL("../../../assets/food/noodles/ndl005-oblique-v5.png", import.meta.url).href,
};
const noodleAssetAliases: Readonly<Record<string, string>> = {
  NDL006: new URL("../../../assets/food/noodles/ndl001-oblique-v5.png", import.meta.url).href,
  NDL007: noodleAssets.NDL002!,
  NDL008: noodleAssets.NDL003!,
  NDL009: noodleAssets.NDL004!,
  NDL010: noodleAssets.NDL005!,
};

const toppingAssetsByVisualId: Readonly<Record<string, string>> = {
  TOP001: new URL("../../../assets/food/toppings/top001-oblique-v5.png", import.meta.url).href,
  TOP002: new URL("../../../assets/food/toppings/top002-oblique-v5.png", import.meta.url).href,
  TOP003: new URL("../../../assets/food/toppings/top003-oblique-v5.png", import.meta.url).href,
  TOP004: new URL("../../../assets/food/toppings/top004-oblique-v5.png", import.meta.url).href,
  TOP005: new URL("../../../assets/food/toppings/top005-oblique-v5.png", import.meta.url).href,
  TOP006: new URL("../../../assets/food/toppings/top006-oblique-v5.png", import.meta.url).href,
  TOP007: new URL("../../../assets/food/toppings/top007-oblique-v5.png", import.meta.url).href,
  TOP008: new URL("../../../assets/food/toppings/top008-oblique-v5.png", import.meta.url).href,
  TOP009: new URL("../../../assets/food/toppings/top009-oblique-v5.png", import.meta.url).href,
  TOP010: new URL("../../../assets/food/toppings/top010-oblique-v5.png", import.meta.url).href,
  TOP011: new URL("../../../assets/food/toppings/top011-oblique-v5.png", import.meta.url).href,
  TOP012: new URL("../../../assets/food/toppings/top012-oblique-v5.png", import.meta.url).href,
  TOP013: new URL("../../../assets/food/toppings/top013-oblique-v5.png", import.meta.url).href,
  TOP025: new URL("../../../assets/food/toppings/top001-oblique-v5.png", import.meta.url).href,
  TOP026: new URL("../../../assets/food/toppings/top005-oblique-v5.png", import.meta.url).href,
  TOP027: new URL("../../../assets/food/toppings/top008-oblique-v5.png", import.meta.url).href,
  TOP028: new URL("../../../assets/food/toppings/top009-oblique-v5.png", import.meta.url).href,
  TOP029: new URL("../../../assets/food/toppings/top002-oblique-v5.png", import.meta.url).href,
  TOP030: new URL("../../../assets/food/toppings/top003-oblique-v5.png", import.meta.url).href,
  TOP031: new URL("../../../assets/food/toppings/top004-oblique-v5.png", import.meta.url).href,
  TOP032: new URL("../../../assets/food/toppings/top006-oblique-v5.png", import.meta.url).href,
  TOP033: new URL("../../../assets/food/toppings/top007-oblique-v5.png", import.meta.url).href,
  TOP034: new URL("../../../assets/food/toppings/top010-oblique-v5.png", import.meta.url).href,
  TOP035: new URL("../../../assets/food/toppings/top011-oblique-v5.png", import.meta.url).href,
  TOP036: new URL("../../../assets/food/toppings/top012-oblique-v5.png", import.meta.url).href,
  TOP037: new URL("../../../assets/food/toppings/top013-oblique-v5.png", import.meta.url).href,
  // Draft-only look-development asset; absent from the ingredient catalog and palette.
  TOP038: new URL("../../../assets/food/toppings/top014-oblique-v6.png", import.meta.url).href,
};

const toppingFallbacks: Readonly<Record<string, string>> = {
  "ingredient.scallion": toppingAssetsByVisualId.TOP008!,
  "ingredient.onion": toppingAssetsByVisualId.TOP001!,
  "ingredient.onion:roasted": toppingAssetsByVisualId.TOP002!,
  "ingredient.octopus": toppingAssetsByVisualId.TOP005!,
};

/** Resolves recipe visual IDs to oblique prototype art; unknown IDs keep a deterministic prototype fallback. */
export function resolveBrothAsset(visualAssetId: string): ResolvedBrothAsset {
  return brothAssets[visualAssetId] ?? brothAssetAliases[visualAssetId] ?? brothAssets.BRO001!;
}

export function resolveNoodleAsset(visualAssetId: string): string {
  return noodleAssets[visualAssetId] ?? noodleAssetAliases[visualAssetId] ?? noodleAssets.NDL001!;
}

export function resolveToppingAsset(slot: Pick<RecipeSlot, "visualAssetId" | "ingredientId" | "variantState">): string | undefined {
  if (slot.visualAssetId) {
    const byVisualId = toppingAssetsByVisualId[slot.visualAssetId];
    if (byVisualId) return byVisualId;
  }
  return toppingFallbacks[slot.variantState === "roasted" ? `${slot.ingredientId}:roasted` : slot.ingredientId];
}
