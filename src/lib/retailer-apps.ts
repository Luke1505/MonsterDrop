export interface RetailerAppGuide {
  appName: string;
  retailerId: string;
  howToUse: string;
  activationRequired: boolean;
  officialUrl: string;
}

export const RETAILER_APP_GUIDES: Record<string, RetailerAppGuide> = {
  "Lidl Plus": {
    appName: "Lidl Plus",
    retailerId: "lidl",
    howToUse:
      "Coupon vor dem Bezahlen in der Lidl Plus App aktivieren und an der Kasse die digitale Karte scannen.",
    activationRequired: true,
    officialUrl: "https://www.lidl.de/c/lidl-plus/s10007388",
  },
  "PENNY App": {
    appName: "PENNY App",
    retailerId: "penny",
    howToUse:
      "In der PENNY App ggf. Coupon aktivieren und den QR-Code vor dem Bezahlen an der Kasse scannen.",
    activationRequired: true,
    officialUrl: "https://www.penny.de/service/penny-app",
  },
  "REWE App": {
    appName: "REWE App",
    retailerId: "rewe",
    howToUse:
      "REWE Bonus / App-Coupon in der REWE App aktivieren und den Barcode an der Kasse scannen.",
    activationRequired: true,
    officialUrl: "https://www.rewe.de/service/rewe-app/",
  },
  "Kaufland Card": {
    appName: "Kaufland Card",
    retailerId: "kaufland",
    howToUse:
      "Digitale Kaufland Card (oder physische Karte) an der Kasse scannen — App-Preis gilt direkt ohne Extra-Coupon.",
    activationRequired: false,
    officialUrl: "https://www.kaufland.de/kaufland-card.html",
  },
  "EDEKA App": {
    appName: "EDEKA App",
    retailerId: "edeka",
    howToUse:
      "Markt in der EDEKA App auswählen, Coupon aktivieren und an der Kasse scannen (regional je nach Kaufmann).",
    activationRequired: true,
    officialUrl: "https://www.edeka.de/services/edeka-app.jsp",
  },
  "Netto App": {
    appName: "Netto App",
    retailerId: "netto",
    howToUse:
      "Coupon in der Netto App aktivieren und den Code an der Kasse vorzeigen.",
    activationRequired: true,
    officialUrl: "https://www.netto-online.de/ueber-netto/Netto-App.chtm",
  },
  "ROSSMANN App": {
    appName: "ROSSMANN App",
    retailerId: "rossmann",
    howToUse:
      "10% App-Coupon aktivieren — gilt zusätzlich auf bereits reduzierte Aktionspreise!",
    activationRequired: true,
    officialUrl: "https://www.rossmann.de/de/service-und-hilfe/rossmann-app",
  },
};

export function getAppGuide(appName?: string | null): RetailerAppGuide | null {
  if (!appName) return null;
  const exact = RETAILER_APP_GUIDES[appName];
  if (exact) return exact;
  const lower = appName.toLowerCase();
  return (
    Object.values(RETAILER_APP_GUIDES).find((g) =>
      lower.includes(g.appName.toLowerCase().split(" ")[0])
    ) ?? null
  );
}
