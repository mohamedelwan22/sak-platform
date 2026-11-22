import { prisma } from "../../../lib/prisma.js";
import { NotFoundError } from "../../../lib/errors.js";
import { cmsService } from "../../cms/services/cms.service.js";
import { mapAssetLand } from "../../lands/mappers/asset-land.mapper.js";

function prettifySlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function localizedType(slug: string, nameEn?: string | null, nameAr?: string | null) {
  const en = nameEn || prettifySlug(slug);
  const ar = nameAr || en;
  return { slug, nameEn: en, nameAr: ar, nameByLocale: { en, ar } };
}

/** Public, read-only asset metadata. Never returns non-public custom fields. */
export class PublicAssetsService {
  async getPublicAssetDetail(landId: string) {
    const land = await prisma.land.findUnique({ where: { id: landId } });
    if (!land) throw new NotFoundError("Asset not found");

    const slug = String((land as any).assetType ?? "land");
    let assetType = localizedType(slug);
    try {
      const type = await cmsService.getAssetType(slug, { publicOnly: true });
      assetType = localizedType(type?.slug ?? slug, type?.nameEn, type?.nameAr);
    } catch (error) {
      // Legacy assets may predate the CMS category row. Keep their public page
      // working with a neutral label instead of leaking a hard failure.
      if (!(error instanceof NotFoundError)) throw error;
    }

    const values = await cmsService.getAssetFieldValues(landId, { publicOnly: true });
    const publicFields = (values as any[]).filter((field) => field.isPublic !== false);

    return {
      land: land as unknown as Record<string, unknown>,
      assetType,
      publicFields,
      financial: mapAssetLand(land as unknown as Record<string, unknown>),
    };
  }

  async getPublicAssetTypes() {
    const types = await prisma.assetType.findMany({
      where: { isActive: true, isArchived: false },
      orderBy: { sortOrder: "asc" },
    });

    const activeTypes = (types as any[]).filter((type) => type.isActive && !type.isArchived);
    return Promise.all(
      activeTypes.map(async (type) => {
        const assetCount = await prisma.land.count({
          where: {
            assetType: String(type.slug),
            status: { in: ["active", "partially_sold"] },
          },
        });
        return {
          ...localizedType(String(type.slug), type.nameEn, type.nameAr),
          assetCount,
        };
      }),
    );
  }
}

export const publicAssetsService = new PublicAssetsService();
