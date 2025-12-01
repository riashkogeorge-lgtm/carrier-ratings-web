import { NextResponse } from "next/server";

// Remove tags, convert <br> to comma+space, normalize whitespace
function stripTags(html: string): string {
  return html
    // Decode common HTML entities
    .replace(/&nbsp;/gi, " ")
    .replace(/\u00a0/g, " ") // non-breaking space char
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    // Handle line breaks and tags
    .replace(/<br\s*\/?/gi, ", ")
    .replace(/<[^>]+>/g, "")
    // Clean up whitespace
    .replace(/\s+/g, " ")
    .trim();
}

// Helper: run regex on the HTML and return cleaned group 1
function matchOne(html: string, regex: RegExp): string | null {
  const m = html.match(regex);
  if (!m) return null;
  return stripTags(m[1]);
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dot = searchParams.get("dot");
    const mc = searchParams.get("mc");

    if (!dot && !mc) {
      return NextResponse.json(
        { error: "Missing ?dot=DOTNUMBER or ?mc=MCNUMBER" },
        { status: 400 }
      );
    }

    const baseUrl = "https://safer.fmcsa.dot.gov/query.asp";

    const isDot = !!dot;
    const queryParam = isDot ? "USDOT" : "MC";
    const queryString = isDot ? dot! : mc!;
    // fallback identifier used when the HTML doesn't include a USDOT header
    const fallbackId = dot ?? mc!;

    const params = new URLSearchParams({
      query_param: queryParam,
      query_string: queryString,
      query_type: "queryCarrierSnapshot",
      searchtype: "ANY",
    });

    const url = `${baseUrl}?${params.toString()}`;

    const res = await fetch(url);

    if (!res.ok) {
      const body = await res.text();
      return NextResponse.json(
        {
          error: "SAFER returned an error",
          status: res.status,
          body,
        },
        { status: res.status }
      );
    }

    const html = await res.text();

    // 🔹 Case 1: INACTIVE record
    const inactive =
      html.includes("Company Snapshot RECORD INACTIVE") ||
      html.includes("is INACTIVE in the SAFER database.");

    if (inactive) {
      const inactiveDot =
        html.match(/USDOT Number\s*=\s*([0-9]+)/)?.[1] ?? fallbackId;

      return NextResponse.json(
        {
          isInactive: true,
          carrierName: null,
          usdotNumber: inactiveDot,
          mcNumber: null,
          entityType: null,
          usdotStatus: "INACTIVE",
          outOfServiceDate: null,
          mcs150FormDate: null,
          mcs150MileageYear: null,
          physicalAddress: null,
          mailingAddress: null,
          phone: null,
          powerUnits: null,
          drivers: null,
          operatingAuthorityStatus: null,
          rawHtml: html,
          message: "Record is INACTIVE in the SAFER database.",
        },
        { status: 200 }
      );
    }

    // 🔹 Case 2: ACTIVE snapshot

    // Header block: <B>XML LTL LLC</B><br> USDOT Number: 2614442<br>
    const headerMatch = html.match(
      /<FONT[^>]*>\s*<B>\s*([^<]+?)\s*<\/B>\s*<br>\s*USDOT Number:\s*([0-9]+)\s*<br>/i
    );
    const carrierName = headerMatch ? stripTags(headerMatch[1]) : null;
    const usdotNumber = headerMatch ? headerMatch[2] : fallbackId;

    const entityType = matchOne(
      html,
      /Entity Type:<\/A>[\s\S]*?<TD[^>]*>([\s\S]*?)<\/TD>/i
    );

    const usdotStatus = matchOne(
      html,
      /USDOT Status:<\/A>[\s\S]*?<TD[^>]*>([\s\S]*?)<\/TD>/i
    );

    const outOfServiceDate = matchOne(
      html,
      /Out of Service Date:<\/a>[\s\S]*?<TD[^>]*>([\s\S]*?)<\/TD>/i
    );

    const mcs150FormDate = matchOne(
      html,
      /MCS-150 Form Date:<\/A>[\s\S]*?<TD[^>]*>([\s\S]*?)<\/TD>/i
    );

    const mcs150MileageYear = matchOne(
      html,
      /MCS-150 Mileage \(Year\):<\/A>[\s\S]*?<TD[^>]*>([\s\S]*?)<\/TD>/i
    );

    const operatingAuthorityStatus = matchOne(
      html,
      /Operating Authority Status:<\/A>[\s\S]*?<TD[^>]*>([\s\S]*?)<\/TD>/i
    );

    const mcNumber = matchOne(
      html,
      /MC\/MX\/FF Number\(s\):<\/A>[\s\S]*?<TD[^>]*>([\s\S]*?)<\/TD>/i
    );

    const physicalAddress = matchOne(
      html,
      /Physical Address:<\/A>[\s\S]*?<TD[^>]*>([\s\S]*?)<\/TD>/i
    );

    const mailingAddress = matchOne(
      html,
      /Mailing Address:<\/A>[\s\S]*?<TD[^>]*>([\s\S]*?)<\/TD>/i
    );

    const phone = matchOne(
      html,
      /Phone:<\/A>[\s\S]*?<TD[^>]*>([\s\S]*?)<\/TD>/i
    );

    const powerUnits = matchOne(
      html,
      /Power Units:<\/A>[\s\S]*?<TD[^>]*>([\s\S]*?)<\/TD>/i
    );

    const drivers = matchOne(
      html,
      /Drivers:<\/A>[\s\S]*?<TD[^>]*>[\s\S]*?<B>([\s\S]*?)<\/TD>/i
    );

    return NextResponse.json(
      {
        isInactive: false,
        carrierName,
        usdotNumber,
        mcNumber,
        entityType,
        usdotStatus,
        outOfServiceDate,
        mcs150FormDate,
        mcs150MileageYear,
        physicalAddress,
        mailingAddress,
        phone,
        powerUnits,
        drivers,
        operatingAuthorityStatus,
        rawHtml: html,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("SAFER route error:", error);
    return NextResponse.json(
      {
        error: "Server error",
        details: error?.message ?? String(error),
      },
      { status: 500 }
    );
  }
}