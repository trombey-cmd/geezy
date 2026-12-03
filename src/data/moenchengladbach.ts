export type LandmarkCategory = 'architektur' | 'sakral' | 'schloss' | 'natur' | 'industrie';

export type BuildingShapeType =
  | 'museum-terrace'
  | 'basilica-spire'
  | 'water-tower'
  | 'moated-castle'
  | 'hall-pavilion'
  | 'stadium-ring'
  | 'sawtooth-mill'
  | 'town-hall'
  | 'baroque-palace'
  | 'park-lake';

export interface CameraPreset {
  id: string;
  label: string;
  easting: number;
  northing: number;
  altitude: number;
  headingDeg: number;
  pitchDeg: number; // 0 = top-down 2D, 68 = oblique 3D
  zoom: number;
  description: string;
}

export interface Landmark {
  id: string;
  name: string;
  shortName: string;
  districtId: 'nord' | 'ost' | 'sued' | 'west';
  quarter: string;
  category: LandmarkCategory;
  categoryLabel: string;
  year: string;
  architect: string;
  elevationM: number;
  easting: number;
  northing: number;
  wgs84: string;
  shape: BuildingShapeType;
  heightScale: number;
  footprintRadiusM: number;
  viewRadiusM: number;
  accentColor: string;
  subtitle: string;
  summary: string;
  essay: string;
  featuredPlate?: boolean;
  figureNumber?: string;
  imageCaption?: string;
}

export type GeobasisPlateKind = 'dop' | 'dgm' | 'dtk';

/**
 * Generates an official Geobasis NRW WMS 1.3.0 GetMap URL in ETRS89 / UTM 32N (EPSG:25832)
 * for Digitales Orthophoto (DOP), DGM1 Reliefschummerung, or Digitale Topographische Karte (DTK).
 */
export function getGeobasisWmsUrl(
  easting: number,
  northing: number,
  halfWidthM: number,
  kind: GeobasisPlateKind,
  widthPx = 800,
  heightPx = 500
): string {
  const halfHeightM = halfWidthM * (heightPx / widthPx);
  const bbox = [
    Math.round(easting - halfWidthM),
    Math.round(northing - halfHeightM),
    Math.round(easting + halfWidthM),
    Math.round(northing + halfHeightM),
  ].join(',');

  if (kind === 'dop') {
    return `https://www.wms.nrw.de/geobasis/wms_nw_dop?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=nw_dop_rgb&STYLES=&CRS=EPSG:25832&BBOX=${bbox}&WIDTH=${widthPx}&HEIGHT=${heightPx}&FORMAT=image/jpeg`;
  }
  if (kind === 'dgm') {
    return `https://www.wms.nrw.de/geobasis/wms_nw_dgm-schummerung?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=nw_dgm-schummerung_pan&STYLES=&CRS=EPSG:25832&BBOX=${bbox}&WIDTH=${widthPx}&HEIGHT=${heightPx}&FORMAT=image/png`;
  }
  return `https://www.wms.nrw.de/geobasis/wms_nw_dtk?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=nw_dtk_col&STYLES=&CRS=EPSG:25832&BBOX=${bbox}&WIDTH=${widthPx}&HEIGHT=${heightPx}&FORMAT=image/png`;
}

export interface District {
  id: 'nord' | 'ost' | 'sued' | 'west';
  name: string;
  shortLabel: string;
  areaKm2: number;
  population: number;
  greenSharePct: number;
  highestPointM: number;
  quarters: string[];
  character: string;
  description: string;
  fillTint: string;
  strokeColor: string;
  centroid: { easting: number; northing: number };
  polygon: Array<[number, number]>; // [easting, northing]
}

export interface GreenCorridor {
  id: string;
  name: string;
  type: 'forest' | 'park' | 'floodplain';
  polygon: Array<[number, number]>;
}

export interface EpochItem {
  id: string;
  yearStart: number;
  yearEnd: number;
  spanLabel: string;
  title: string;
  subtitle: string;
  keyPlaceId: string;
  keyPlaceName: string;
  architecturalNote: string;
  narrative: string;
  color: string;
}

export const DZ_NRW_SOURCE_URL =
  'https://www.dz.nrw.de/?lang=de&vm=3D&cam=321293.4919352947%2C5675117.830154703%2C3738.900710218884%2C352.0608394010642%2C1.2787186994334874%2C55&srs=25832';

export const DZ_NRW_ORIGIN = {
  easting: 321293.49,
  northing: 5675117.83,
  altitude: 3738.9,
  headingDeg: 352.06,
  pitchRad: 1.2787,
  fovDeg: 55,
  srs: 'EPSG:25832',
};

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'dz-nrw',
    label: 'DZ NRW 3D-Ansicht',
    easting: 321293,
    northing: 5674600,
    altitude: 3739,
    headingDeg: -8,
    pitchDeg: 58,
    zoom: 1.0,
    description: 'Schrägluft-Perspektive nach dem Digitalen Zwilling NRW (ETRS89 / UTM 32N).',
  },
  {
    id: 'abteiberg',
    label: 'Abteiberg Fokus',
    easting: 320640,
    northing: 5674420,
    altitude: 1650,
    headingDeg: 22,
    pitchDeg: 62,
    zoom: 1.65,
    description: 'Nahansicht auf den eiszeitlichen Sporn mit Münster St. Vitus und Museum Abteiberg.',
  },
  {
    id: 'schloss-rheydt',
    label: 'Niers & Schloss Rheydt',
    easting: 323450,
    northing: 5673600,
    altitude: 2100,
    headingDeg: -26,
    pitchDeg: 56,
    zoom: 1.45,
    description: 'Blick in die Niersniederung über Volksgarten und Renaissance-Wasserschloss Rheydt.',
  },
  {
    id: 'top-down',
    label: 'Kartenaufsicht 2D',
    easting: 320500,
    northing: 5673200,
    altitude: 5400,
    headingDeg: 0,
    pitchDeg: 0,
    zoom: 0.92,
    description: 'Orthogonale D3-Kartographie der Höhenlinien, Bezirksgrenzen und Grünzüge.',
  },
];

export const LANDMARKS: Landmark[] = [
  {
    id: 'museum-abteiberg',
    name: 'Museum Abteiberg',
    shortName: 'Museum Abteiberg',
    districtId: 'nord',
    quarter: 'Gladbach · Abteiberg',
    category: 'architektur',
    categoryLabel: 'Postmoderne Architektur',
    year: '1982',
    architect: 'Hans Hollein',
    elevationM: 68,
    easting: 320660,
    northing: 5674408,
    wgs84: '51,1929° N · 6,4334° O',
    shape: 'museum-terrace',
    heightScale: 1.15,
    footprintRadiusM: 140,
    viewRadiusM: 125,
    accentColor: '#9A3412',
    subtitle: 'Skulpturale Terrassenarchitektur am Hang des Vitusberges',
    summary:
      'Hans Holleins begehbare Stadtlandschaft aus zigguratförmigen Backstein- und Marmor-Pavillons verbindet zeitgenössische Kunst direkt mit der Hangkante.',
    essay:
      'Als das Städtische Museum Abteiberg 1982 eröffnet wurde, setzte der Wiener Architekt Hans Hollein der industriellen Textilstadt ein weltweit beachtetes Manifest der Postmoderne entgegen. Statt eines geschlossenen Museumsblocks entwarf er eine in den Hang gegrabene Terrassenlandschaft: Sandsteintreppen, kupferne Sheddächer und das diagonale Glasprisma schieben sich organisch in den historischen Abteigarten unterhalb des Münsters.',
    featuredPlate: true,
    figureNumber: 'Abb. 1',
    imageCaption: 'Museum Abteiberg und Münster St. Vitus am Hang des Vitusberges (Geobasis NRW · EPSG:25832).',
  },
  {
    id: 'muenster-st-vitus',
    name: 'Münster St. Vitus',
    shortName: 'Münster St. Vitus',
    districtId: 'nord',
    quarter: 'Gladbach · Abteiberg',
    category: 'sakral',
    categoryLabel: 'Romanik & Gotik',
    year: '974 / 1275',
    architect: 'Meister Gerhard (Chor)',
    elevationM: 72,
    easting: 320582,
    northing: 5674367,
    wgs84: '51,1925° N · 6,4323° O',
    shape: 'basilica-spire',
    heightScale: 1.65,
    footprintRadiusM: 135,
    viewRadiusM: 120,
    accentColor: '#78350F',
    subtitle: 'Ursprung der Stadt auf dem eiszeitlichen Vitusberg',
    summary:
      'Die päpstliche Basilica minor krönt mit ihrem gotischen Hochchor und der romanischen Krypta die höchste Erhebung der historischen Altstadt.',
    essay:
      'Auf diesem markanten Geländesporn gründeten Erzbischof Gero von Köln und der Mönch Sandrad im Jahr 974 eine Benediktinerabtei, die Mönchengladbach seinen Namen gab. Vom romanischen Langhaus über die früheste Hallenkrypta am Niederrhein bis zum lichtdurchfluteten hochgotischen Chor von Kölner Dombaumeister Gerhard bildet das Münster das steinerne Gedächtnis der Stadt.',
  },
  {
    id: 'alter-markt',
    name: 'Alter Markt & Hindenburgstraße',
    shortName: 'Alter Markt',
    districtId: 'nord',
    quarter: 'Gladbach · Stadtkern',
    category: 'architektur',
    categoryLabel: 'Historisches Stadtzentrum',
    year: '1366 / 1890',
    architect: 'Bürgerliche Stadtbaukunst',
    elevationM: 65,
    easting: 320534,
    northing: 5674627,
    wgs84: '51,1948° N · 6,4314° O',
    shape: 'town-hall',
    heightScale: 0.9,
    footprintRadiusM: 145,
    viewRadiusM: 150,
    accentColor: '#57534E',
    subtitle: 'Marktplatz auf dem Höhenrücken zwischen Abtei und Gründerzeitachse',
    summary:
      'Vom barocken Rathaus Abtei bis zur Hindenburgstraße spannt sich der urbane Hauptkamm zwischen mittelalterlichem Markt und moderner Einkaufsachse.',
    essay:
      'Der Alte Markt bildet seit der Stadtrechtsverleihung 1366 die gute Stube auf dem Rücken des Gladbacher Höhenzugs. Unmittelbar neben dem Rathaus Abtei – den erhaltenen Konventsgebäuden der ehemaligen Benediktinerabtei – fällt das Gelände sowohl nach Norden zum Wasserturm als auch nach Osten zur Niersaue ab.',
  },
  {
    id: 'wasserturm',
    name: 'Wasserturm Viersener Straße',
    shortName: 'Wasserturm',
    districtId: 'nord',
    quarter: 'Am Wasserturm · Nord',
    category: 'architektur',
    categoryLabel: 'Jugendstil-Monument',
    year: '1909',
    architect: 'Otto Greiß',
    elevationM: 71,
    easting: 320213,
    northing: 5675342,
    wgs84: '51,2012° N · 6,4265° O',
    shape: 'water-tower',
    heightScale: 1.5,
    footprintRadiusM: 115,
    viewRadiusM: 95,
    accentColor: '#9A3412',
    subtitle: '51 Meter hoher Jugendstil-Turm über den Gründerzeitalleen',
    summary:
      'Als eines der schönsten technischen Bauwerke des Rheinlands verbindet der Turm Klinkerbauweise, Sandsteinreliefs und eine geschwungene Kupferhaube.',
    essay:
      'Auf dem hohen Rücken nördlich der Altstadt errichtete Stadtbaumeister Otto Greiß zwischen 1907 und 1909 den monumentalen Wasserturm. Mit seiner umlaufenden Aussichtsgalerie, feingliedrigen Backsteinornamenten und der markanten Laterne markiert er bis heute die nördliche Silhouette des Gladbacher Höhenzugs.',
    featuredPlate: true,
    figureNumber: 'Abb. 3',
    imageCaption: 'Der Jugendstil-Wasserturm an der Viersener Straße 115 im Gefüge der Gründerzeit-Alleen (Geobasis NRW).',
  },
  {
    id: 'bunter-garten',
    name: 'Bunter Garten & Kaiser-Friedrich-Halle',
    shortName: 'Bunter Garten',
    districtId: 'nord',
    quarter: 'Eicken · Bunter Garten',
    category: 'natur',
    categoryLabel: 'Botanischer Park & Jugendstil',
    year: '1903 / 1957',
    architect: 'F. X. Schütz & Gartenamt',
    elevationM: 54,
    easting: 320864,
    northing: 5675358,
    wgs84: '51,2015° N · 6,4358° O',
    shape: 'hall-pavilion',
    heightScale: 0.85,
    footprintRadiusM: 190,
    viewRadiusM: 250,
    accentColor: '#14532D',
    subtitle: 'Grünes Festspiel- und Arboretum-Ensemble im Osten des Zentrums',
    summary:
      'Über 1.400 Pflanzenarten, Rhododendren, alte Buchenbestände und die prachtvolle Kaiser-Friedrich-Halle prägen die Parkmeile.',
    essay:
      'Aus dem 1903 eröffneten Konzert- und Gesellschaftshaus der Kaiser-Friedrich-Halle entwickelte sich zusammen mit dem Botanischen Garten und der Vogelvoliere das weitläufige Parkkontinuum des Bunten Gartens. Im topographischen Gefälle vermittelt der Park zwischen dem trockenen Höhenrücken und den feuchten Niederungsböden im Osten.',
    featuredPlate: true,
    figureNumber: 'Abb. 4',
    imageCaption: 'Botanischer Park Bunter Garten und Kaiser-Friedrich-Halle am Rand des Stadtrückens (Geobasis NRW).',
  },
  {
    id: 'volksgarten',
    name: 'Volksgarten & Weiher',
    shortName: 'Volksgarten',
    districtId: 'ost',
    quarter: 'Bungt · Volksgarten',
    category: 'natur',
    categoryLabel: 'Landschaftspark',
    year: '1898',
    architect: 'Peter Bungart (Stiftung)',
    elevationM: 44,
    easting: 322932,
    northing: 5674298,
    wgs84: '51,1926° N · 6,4659° O',
    shape: 'park-lake',
    heightScale: 0.45,
    footprintRadiusM: 210,
    viewRadiusM: 340,
    accentColor: '#14532D',
    subtitle: 'Weitläufige Parkanlage am Übergang zur Niersniederung',
    summary:
      'Gespeist von Grund- und Quellwasser bildet der Volksgartenweiher mit seinen Buchenhainen die grüne Lunge zwischen Gladbach und Rheydt.',
    essay:
      'Dank der Stiftung des Fabrikanten Peter Bungart entstand Ende des 19. Jahrhunderts am Fuße des Höhenrückens ein englischer Landschaftspark. Heute verbindet der Volksgarten als ökologisches Scharnier den Bungtwald mit dem Niers-Grünzug und Schloss Rheydt.',
  },
  {
    id: 'monforts-quartier',
    name: 'Monforts Quartier',
    shortName: 'Monforts Quartier',
    districtId: 'sued',
    quarter: 'Schrievers · Rheydt-Nord',
    category: 'industrie',
    categoryLabel: 'Backstein-Industriekultur',
    year: '1884',
    architect: 'Textilmaschinenbau A. Monforts',
    elevationM: 48,
    easting: 321688,
    northing: 5673261,
    wgs84: '51,1829° N · 6,4486° O',
    shape: 'sawtooth-mill',
    heightScale: 0.9,
    footprintRadiusM: 175,
    viewRadiusM: 210,
    accentColor: '#9A3412',
    subtitle: 'Zeugnis des „Rheinischen Manchester“ in der Sheddach-Architektur',
    summary:
      'Historische Klinkerhallen und charakteristische Sägezahndächer erinnern an den weltweiten Aufstieg der Gladbacher Textil- und Maschinenindustrie.',
    essay:
      'Im 19. Jahrhundert wuchs das Doppelstadtgebiet durch Dampfwebereien, Spinnereien und Textilmaschinenbau zum „Rheinischen Manchester“. Das denkmalgeschützte Monforts Quartier bewahrt die typische Backstein-Ornamentik, gusseiserne Stützen und nördlich belichtete Sheddächer als lebendiges Kreativ- und Gewerbeensemble.',
  },
  {
    id: 'schloss-rheydt',
    name: 'Schloss Rheydt',
    shortName: 'Schloss Rheydt',
    districtId: 'ost',
    quarter: 'Bonnenbroich · Niersaue',
    category: 'schloss',
    categoryLabel: 'Renaissance-Wasserschloss',
    year: '1558',
    architect: 'Maximilian Pasqualini',
    elevationM: 42,
    easting: 323949,
    northing: 5673036,
    wgs84: '51,1816° N · 6,4810° O',
    shape: 'moated-castle',
    heightScale: 1.05,
    footprintRadiusM: 185,
    viewRadiusM: 190,
    accentColor: '#9A3412',
    subtitle: 'Einziges vollständig erhaltenes Renaissanceschloss am Niederrhein',
    summary:
      'Umgeben von weitläufigen Wassergräben und Kasematten der Niersniederung spiegelt der Backsteinbau italienisch-niederländische Baukunst.',
    essay:
      'Im Auftrag des Burgherrn Otto von Bylandt schuf der aus Bologna stammende Festungsbaumeister Maximilian Pasqualini ab 1558 ein Juwel der Renaissance am Niederrhein. Die offene Tuffstein-Arkadenloggia des Herrenhauses, die Kasematten-Bastionen und die doppelte Grabenanlage nutzen die flache Niersaue als natürlichen Schutz- und Spiegelraum.',
    featuredPlate: true,
    figureNumber: 'Abb. 2',
    imageCaption: 'Schloss Rheydt mit Kasematten-Bastionen und doppeltem Wassergraben in der Niersaue (Geobasis NRW).',
  },
  {
    id: 'rheydt-markt',
    name: 'Rheydt Markt & Rathaus',
    shortName: 'Rheydt Zentrum',
    districtId: 'sued',
    quarter: 'Rheydt · Stadtkern',
    category: 'architektur',
    categoryLabel: 'Neorenaissance & Nachkriegsmoderne',
    year: '1896',
    architect: 'Robert Neuhaus',
    elevationM: 51,
    easting: 321427,
    northing: 5671544,
    wgs84: '51,1674° N · 6,4457° O',
    shape: 'town-hall',
    heightScale: 1.15,
    footprintRadiusM: 155,
    viewRadiusM: 165,
    accentColor: '#57534E',
    subtitle: 'Eigenständiger südlicher Pol der Doppelstadt Mönchengladbach',
    summary:
      'Das Rathaus Rheydt mit seinem 56 Meter hohen Rathausturm markiert das stolze Zentrum der bis 1975 eigenständigen Großstadt.',
    essay:
      'Mönchengladbach ist bis heute durch seine Polyzentralität geprägt: Gladbach auf dem nördlichen Höhenzug und Rheydt im Süden bilden zwei vollwertige Stadtzentren. Das 1896 vollendete Rathaus am Rheydter Marktplatz symbolisiert mit seinen Treppengiebeln und dem hohen Turm das bürgerliche Selbstbewusstsein der ehemaligen Textilstadt.',
  },
  {
    id: 'borussia-park',
    name: 'Borussia-Park im Nordpark',
    shortName: 'Borussia-Park',
    districtId: 'west',
    quarter: 'Holt · Nordpark',
    category: 'architektur',
    categoryLabel: 'Landschafts- & Stadionarchitektur',
    year: '2004',
    architect: 'Planungsbüro Nordpark',
    elevationM: 56,
    easting: 317238,
    northing: 5672494,
    wgs84: '51,1746° N · 6,3854° O',
    shape: 'stadium-ring',
    heightScale: 0.95,
    footprintRadiusM: 220,
    viewRadiusM: 340,
    accentColor: '#14532D',
    subtitle: 'Monumentale Arena eingebettet in die offene Parklandschaft im Westen',
    summary:
      'Auf dem Gelände ehemaliger Militärareale entstand westlich der A61 ein neuer urbaner Anziehungspunkt für über 54.000 Besucher.',
    essay:
      'Wo einst Kasernen den westlichen Stadtrand trennten, öffnet sich heute der Nordpark mit weiten Sichtachsen, Wasserbecken und dem ellipsenförmigen Stadion des VfL Borussia Mönchengladbach. Topographisch liegt der Nordpark auf der sanft abfallenden Westabdachung zwischen Hardter Wald und Stadtkern.',
  },
  {
    id: 'hardter-wald',
    name: 'Hardter Wald',
    shortName: 'Hardter Wald',
    districtId: 'west',
    quarter: 'Hardt · West',
    category: 'natur',
    categoryLabel: 'Historischer Stadtwald',
    year: 'Seit Mittelalter',
    architect: 'Eiszeitliche Schotterterrasse',
    elevationM: 63,
    easting: 313994,
    northing: 5674753,
    wgs84: '51,1939° N · 6,3379° O',
    shape: 'park-lake',
    heightScale: 0.65,
    footprintRadiusM: 260,
    viewRadiusM: 480,
    accentColor: '#14532D',
    subtitle: 'Geschlossener Kiefern- und Laubwald an der westlichen Stadtgrenze',
    summary:
      'Das größte zusammenhängende Waldgebiet der Stadt schützt als grüner Westflügel die Grundwasserleiter der Schwalm-Nette-Platte.',
    essay:
      'Auf den sandigen Hauptterrassenböden im Westen Mönchengladbachs erstreckt sich der Hardter Wald als stille Gegenwelt zur verdichteten Innenstadt. Alte Eichen- und Kiefernbestände säumen die historischen Landwehren und bilden das westliche Gegengewicht zum feuchten Niers-Tal im Osten.',
  },
  {
    id: 'schloss-wickrath',
    name: 'Schloss Wickrath & Niersauen',
    shortName: 'Schloss Wickrath',
    districtId: 'west',
    quarter: 'Wickrath · Südwest',
    category: 'schloss',
    categoryLabel: 'Barocke Wasseranlage',
    year: '1746',
    architect: 'François Soiron',
    elevationM: 47,
    easting: 319213,
    northing: 5667278,
    wgs84: '51,1284° N · 6,4162° O',
    shape: 'baroque-palace',
    heightScale: 0.95,
    footprintRadiusM: 195,
    viewRadiusM: 250,
    accentColor: '#1E3A8A',
    subtitle: 'Barocke Parkinsel in Form einer Grafenkrone an der oberen Niers',
    summary:
      'Zwei symmetrische Vorburgen, ein barocker Torbau und ein sternförmiges Wassergraben-Parterre prägen den Eingang ins südliche Nierstal.',
    essay:
      'Bevor die Niers nach Norden Richtung Rheydt fließt, umspült sie das im 18. Jahrhundert von Baumeister François Soiron gestaltete barocke Ensemble von Schloss Wickrath. Der historische Schlosspark mit seinen Alleen und dem Landgestüt zählt zu den charaktervollsten Kulturlandschaften des Niederrheins.',
  },
];

export const DISTRICTS: District[] = [
  {
    id: 'nord',
    name: 'Stadtbezirk Nord',
    shortLabel: 'Nord',
    areaKm2: 33.4,
    population: 69400,
    greenSharePct: 34,
    highestPointM: 76,
    quarters: ['Gladbach', 'Abteiberg', 'Am Wasserturm', 'Eicken', 'Windberg', 'Hardt', 'Venn'],
    character: 'Historischer Höhenrücken, Gründerzeit & Museen',
    description:
      'Umfasst die mittelalterliche Keimzelle am Abteiberg, die Gründerzeitviertel rund um den Wasserturm, den Bunten Garten sowie die bewaldeten Ausläufer bis Hardt.',
    fillTint: 'rgba(154, 52, 18, 0.08)',
    strokeColor: '#9A3412',
    centroid: { easting: 319800, northing: 5675600 },
    polygon: [
      [314200, 5673800],
      [314800, 5677600],
      [319800, 5678200],
      [323100, 5677200],
      [322500, 5674300],
      [319100, 5673900],
    ],
  },
  {
    id: 'ost',
    name: 'Stadtbezirk Ost',
    shortLabel: 'Ost',
    areaKm2: 41.8,
    population: 52100,
    greenSharePct: 48,
    highestPointM: 49,
    quarters: ['Neuwerk', 'Lürrip', 'Volksgarten', 'Bungt', 'Giesenkirchen', 'Schelsen'],
    character: 'Niersniederung, Parks & Wasserschlösser',
    description:
      'Folgt der weiten Niersniederung im Osten der Stadt – geprägt von Auenwiesen, Volksgarten, Neuwerk und der Renaissanceanlage Schloss Rheydt.',
    fillTint: 'rgba(20, 83, 45, 0.08)',
    strokeColor: '#14532D',
    centroid: { easting: 324200, northing: 5674100 },
    polygon: [
      [322500, 5674300],
      [323100, 5677200],
      [326400, 5676400],
      [326800, 5671800],
      [324800, 5670200],
      [322300, 5672300],
    ],
  },
  {
    id: 'sued',
    name: 'Stadtbezirk Süd',
    shortLabel: 'Süd',
    areaKm2: 39.2,
    population: 76300,
    greenSharePct: 29,
    highestPointM: 58,
    quarters: ['Rheydt', 'Odenkirchen', 'Mülfort', 'Geistenbeck', 'Pongs', 'Schrievers'],
    character: 'Zweites Zentrum Rheydt & Textil-Industriekultur',
    description:
      'Der bevölkerungsreichste Bezirk rund um den Rheydter Markt, Odenkirchen und die großen Backsteinquartiere der ehemaligen Textilindustrie.',
    fillTint: 'rgba(120, 53, 15, 0.07)',
    strokeColor: '#78350F',
    centroid: { easting: 321800, northing: 5670500 },
    polygon: [
      [319800, 5673400],
      [322500, 5674300],
      [322300, 5672300],
      [324800, 5670200],
      [323200, 5667600],
      [320200, 5668400],
    ],
  },
  {
    id: 'west',
    name: 'Stadtbezirk West',
    shortLabel: 'West',
    areaKm2: 56.1,
    population: 68900,
    greenSharePct: 54,
    highestPointM: 69,
    quarters: ['Nordpark', 'Holt', 'Rheindahlen', 'Wickrath', 'Hehn', 'Wanlo'],
    character: 'Weite Bördelandschaft, Nordpark & Schloss Wickrath',
    description:
      'Flächengrößter Bezirk vom Hardter Wald über den Nordpark und die historische Ackerbürgerstadt Rheindahlen bis zum Barockschloss Wickrath.',
    fillTint: 'rgba(30, 58, 138, 0.07)',
    strokeColor: '#1E3A8A',
    centroid: { easting: 317200, northing: 5671200 },
    polygon: [
      [314200, 5673800],
      [319100, 5673900],
      [319800, 5673400],
      [320200, 5668400],
      [316200, 5667400],
      [313900, 5670800],
    ],
  },
];

// Meandering Niers River from South (Wickrath) through Schloss Rheydt & Neuwerk Northwards
export const NIERS_RIVER_PATH: Array<[number, number]> = [
  [319213, 5667278], // Schloss Wickrath
  [320300, 5668450],
  [321900, 5669600],
  [323450, 5671350],
  [324100, 5673040], // Schloss Rheydt
  [324250, 5674400],
  [324650, 5675800],
  [324200, 5677400],
  [323700, 5678400],
];

// Historic Gladbach Stream Axis (from Abteiberg spring Eastwards to Niers)
export const GLADBACH_AXIS_PATH: Array<[number, number]> = [
  [320680, 5674460],
  [321750, 5674380],
  [322932, 5674298], // Volksgarten
  [324250, 5674400],
];

export const GREEN_ZONES: GreenCorridor[] = [
  {
    id: 'hardter-wald-zone',
    name: 'Hardter Wald',
    type: 'forest',
    polygon: [
      [313200, 5673600],
      [313400, 5675800],
      [315300, 5676000],
      [315900, 5674600],
      [315100, 5673400],
    ],
  },
  {
    id: 'bunter-garten-zone',
    name: 'Bunter Garten',
    type: 'park',
    polygon: [
      [320550, 5675150],
      [320750, 5676250],
      [321650, 5676100],
      [321450, 5675200],
    ],
  },
  {
    id: 'volksgarten-zone',
    name: 'Volksgarten & Bungt',
    type: 'park',
    polygon: [
      [322450, 5673800],
      [322650, 5674850],
      [323750, 5674750],
      [323650, 5673700],
    ],
  },
  {
    id: 'niers-schloss-zone',
    name: 'Schlosspark Rheydt & Niersaue',
    type: 'floodplain',
    polygon: [
      [323500, 5672450],
      [323700, 5673650],
      [324750, 5673550],
      [324600, 5672350],
    ],
  },
  {
    id: 'wickrath-park-zone',
    name: 'Schlosspark Wickrath',
    type: 'floodplain',
    polygon: [
      [318800, 5666900],
      [319000, 5668000],
      [320100, 5667900],
      [319850, 5666800],
    ],
  },
];

// Bounding box in ETRS89 / UTM 32N for our D3 contour & map field
export const MAP_BOUNDS = {
  minE: 313000,
  maxE: 327200,
  minN: 5666600,
  maxN: 5678600,
};

/**
 * Deterministic elevation model (meters above sea level, m ü. NHN)
 * capturing the Viersen–Mönchengladbach glacial ridge (Abteiberg 72m, Wasserturm 71m),
 * the western Schwalm-Nette terrace (56–65m), and the eastern Niers floodplain (38–44m).
 */
export function getElevationAt(easting: number, northing: number): number {
  const dxAbtei = (easting - 320600) / 1400;
  const dyAbtei = (northing - 5674420) / 1600;
  const abteibergPeak = 21 * Math.exp(-(dxAbtei * dxAbtei + dyAbtei * dyAbtei));

  const dxWasser = (easting - 320213) / 1200;
  const dyWasser = (northing - 5675342) / 1450;
  const wasserturmRidge = 16 * Math.exp(-(dxWasser * dxWasser + dyWasser * dyWasser));

  const dxHardt = (easting - 314200) / 2600;
  const dyHardt = (northing - 5674750) / 2800;
  const hardtTerrace = 14 * Math.exp(-(dxHardt * dxHardt + dyHardt * dyHardt));

  // Niers floodplain valley depression along the eastern/southern meander
  const valleyCenterE = 324050 - Math.max(0, 5672000 - northing) * 0.65;
  const distToValley = Math.abs(easting - valleyCenterE) / 1650;
  const niersDepression = -13 * Math.exp(-(distToValley * distToValley));

  const base = 51 + (321600 - easting) * 0.0007 + (northing - 5672000) * 0.0003;
  const undulation =
    1.6 * Math.sin(easting / 1100) * Math.cos(northing / 1300) +
    0.8 * Math.sin((easting + northing) / 700);

  return Math.max(37, Math.min(76, base + abteibergPeak + wasserturmRidge + hardtTerrace + niersDepression + undulation));
}

export function buildElevationGrid(cols: number, rows: number): {
  values: number[];
  cols: number;
  rows: number;
} {
  const values: number[] = new Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const fracY = r / (rows - 1);
    const northing = MAP_BOUNDS.maxN - fracY * (MAP_BOUNDS.maxN - MAP_BOUNDS.minN);
    for (let c = 0; c < cols; c++) {
      const fracX = c / (cols - 1);
      const easting = MAP_BOUNDS.minE + fracX * (MAP_BOUNDS.maxE - MAP_BOUNDS.minE);
      values[r * cols + c] = getElevationAt(easting, northing);
    }
  }
  return { values, cols, rows };
}

/**
 * Converts ETRS89 / UTM Zone 32N (EPSG:25832) meters to WGS84 [longitude, latitude] degrees.
 */
export function utm32ToLngLat(easting: number, northing: number): [number, number] {
  const a = 6378137.0;
  const f = 1 / 298.257223563;
  const e2 = 2 * f - f * f;
  const ePrime2 = e2 / (1 - e2);
  const k0 = 0.9996;
  const x = easting - 500000.0;
  const y = northing;
  const M = y / k0;
  const mu = M / (a * (1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 * e2 * e2) / 256));
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * Math.pow(e1, 4)) / 32) * Math.sin(4 * mu) +
    ((151 * Math.pow(e1, 3)) / 96) * Math.sin(6 * mu) +
    ((1097 * Math.pow(e1, 4)) / 512) * Math.sin(8 * mu);
  const sinP = Math.sin(phi1);
  const cosP = Math.cos(phi1);
  const tanP = Math.tan(phi1);
  const N1 = a / Math.sqrt(1 - e2 * sinP * sinP);
  const T1 = tanP * tanP;
  const C1 = ePrime2 * cosP * cosP;
  const R1 = (a * (1 - e2)) / Math.pow(1 - e2 * sinP * sinP, 1.5);
  const D = x / (N1 * k0);
  const lat =
    phi1 -
    ((N1 * tanP) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ePrime2) * Math.pow(D, 4)) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ePrime2 - 3 * C1 * C1) * Math.pow(D, 6)) /
          720);
  const lon0 = (9 * Math.PI) / 180;
  const lon =
    lon0 +
    (D -
      ((1 + 2 * T1 + C1) * Math.pow(D, 3)) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ePrime2 + 24 * T1 * T1) * Math.pow(D, 5)) / 120) /
      cosP;
  return [(lon * 180) / Math.PI, (lat * 180) / Math.PI];
}

/**
 * Converts WGS84 [longitude, latitude] degrees to ETRS89 / UTM Zone 32N (EPSG:25832) meters.
 */
export function lngLatToUtm32(lonDeg: number, latDeg: number): [number, number] {
  const a = 6378137.0;
  const f = 1 / 298.257223563;
  const e2 = 2 * f - f * f;
  const ePrime2 = e2 / (1 - e2);
  const k0 = 0.9996;
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const lon0 = (9 * Math.PI) / 180;

  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const tanLat = Math.tan(lat);

  const N = a / Math.sqrt(1 - e2 * sinLat * sinLat);
  const T = tanLat * tanLat;
  const C = ePrime2 * cosLat * cosLat;
  const A = cosLat * (lon - lon0);

  const M =
    a *
    ((1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 * e2 * e2) / 256) * lat -
      ((3 * e2) / 8 + (3 * e2 * e2) / 32 + (45 * e2 * e2 * e2) / 1024) * Math.sin(2 * lat) +
      ((15 * e2 * e2) / 256 + (45 * e2 * e2 * e2) / 1024) * Math.sin(4 * lat) -
      ((35 * e2 * e2 * e2) / 3072) * Math.sin(6 * lat));

  const easting =
    500000 +
    k0 *
      N *
      (A +
        ((1 - T + C) * Math.pow(A, 3)) / 6 +
        ((5 - 18 * T + T * T + 72 * C - 58 * ePrime2) * Math.pow(A, 5)) / 120);

  const northing =
    k0 *
    (M +
      N *
        tanLat *
        ((A * A) / 2 +
          ((5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4)) / 24 +
          ((61 - 58 * T + T * T + 600 * C - 330 * ePrime2) * Math.pow(A, 6)) / 720));

  return [easting, northing];
}

export const TIMELINE_EPOCHS: EpochItem[] = [
  {
    id: 'abbey',
    yearStart: 974,
    yearEnd: 1366,
    spanLabel: '974 – 1366',
    title: 'Abtei auf dem Vitusberg',
    subtitle: 'Klösterliche Gründung und Stadtrechtsverleihung',
    keyPlaceId: 'muenster-st-vitus',
    keyPlaceName: 'Münster St. Vitus',
    architecturalNote: 'Romanische Hallenkrypta & hochgotischer Chor (Meister Gerhard, 1275)',
    narrative:
      'Erzbischof Gero von Köln und der Mönch Sandrad gründen 974 die Benediktinerabtei oberhalb der Gladbach-Quelle. Der strategische Geländesporn über der sumpfigen Niersaue wird zum Ursprung der Stadt; 1366 erhält Gladbach die Stadtrechte.',
    color: '#78350F',
  },
  {
    id: 'renaissance',
    yearStart: 1558,
    yearEnd: 1746,
    spanLabel: '1558 – 1746',
    title: 'Wasserschlösser der Niersaue',
    subtitle: 'Niederrheinische Renaissance und Barock',
    keyPlaceId: 'schloss-rheydt',
    keyPlaceName: 'Schloss Rheydt',
    architecturalNote: 'Italienisch-niederländische Bastions- und Arkadenbaukunst',
    narrative:
      'Entlang der feuchten Niersniederung entstehen repräsentative Wasseranlagen: Maximilian Pasqualini erbaut ab 1558 Schloss Rheydt als bastionsgeschütztes Renaissanceschloss; zwei Jahrhunderte später folgt die barocke Schlossinsel Wickrath.',
    color: '#1E3A8A',
  },
  {
    id: 'textile',
    yearStart: 1850,
    yearEnd: 1914,
    spanLabel: '1850 – 1914',
    title: 'Das „Rheinische Manchester“',
    subtitle: 'Textilindustrie, Gründerzeit & Gartenkunst',
    keyPlaceId: 'wasserturm',
    keyPlaceName: 'Wasserturm & Monforts Quartier',
    architecturalNote: 'Sheddach-Klinkerhallen, Jugendstil-Wasserturm (1909) & Kaiser-Friedrich-Halle',
    narrative:
      'Spinnereien, Webereien und Textilmaschinenbau lassen Gladbach und Rheydt rasant wachsen. Gleichzeitig entstehen die prachtvollen Bürgerparks (Volksgarten 1898, Bunter Garten) und der monumentale Jugendstil-Wasserturm.',
    color: '#9A3412',
  },
  {
    id: 'avantgarde',
    yearStart: 1967,
    yearEnd: 1982,
    spanLabel: '1967 – 1982',
    title: 'Aufbruch der Avantgarde',
    subtitle: 'Johannes Cladders, Joseph Beuys & Hans Hollein',
    keyPlaceId: 'museum-abteiberg',
    keyPlaceName: 'Museum Abteiberg',
    architecturalNote: 'Skulpturale Terrassen-Postmoderne am Abteiberg (1982)',
    narrative:
      'Unter Museumsdirektor Johannes Cladders wird Mönchengladbach zum Laboratorium internationaler Gegenwartskunst (Beuys, Warhol, Richter). 1982 krönt Hans Hollein den Hang unterhalb des Münsters mit dem begehbaren Kunstwerk Museum Abteiberg.',
    color: '#9A3412',
  },
  {
    id: 'green-city',
    yearStart: 2004,
    yearEnd: 2026,
    spanLabel: '2004 – heute',
    title: 'Grüne Doppelstadt im Wandel',
    subtitle: 'Nordpark, Niers-Renaturierung & Masterplan',
    keyPlaceId: 'borussia-park',
    keyPlaceName: 'Borussia-Park & Bunter Garten',
    architecturalNote: 'Landschaftskorridore zwischen Hardter Wald und Niersaue',
    narrative:
      'Ehemalige Industriequartiere wie die Monforts-Hallen verwandeln sich in Kultur- und Wissensorte, die Niers erhält naturnahe Auen zurück und der Nordpark bildet den modernen städtebaulichen Gegenpol im Westen.',
    color: '#14532D',
  },
];
