import { ValidationError } from "../../../lib/errors.js";
import { prisma } from "../../../lib/prisma.js";
import { assetTypeSlugSchema } from "../../cms/validators/index.js";
import { LAND_ASSET_TYPES } from "../validators/index.js";

const legacyAssetTypes = new Set<string>(LAND_ASSET_TYPES);

export interface ResolvedAssetType {
  slug: string;
  assetTypeId?: string;
}

/**
 * Accept historical slugs even when no CMS row exists. Any new slug must be a
 * valid, active, non-archived AssetType. This keeps legacy investments intact
 * while making categories fully dynamic for new assets.
 */
export async function assertAssetTypeAllowed(slug: string): Promise<ResolvedAssetType> {
  const parsed = assetTypeSlugSchema.safeParse(slug);
  if (!parsed.success) {
    throw new ValidationError("Invalid asset type slug");
  }

  if (legacyAssetTypes.has(parsed.data)) {
    return { slug: parsed.data };
  }

  const assetType = await prisma.assetType.findUnique({
    where: { slug: parsed.data },
    select: { id: true, isActive: true, isArchived: true },
  });

  if (!assetType || (assetType as any).isArchived || !(assetType as any).isActive) {
    throw new ValidationError(`Asset type is not available: ${parsed.data}`);
  }

  return { slug: parsed.data, assetTypeId: (assetType as any).id };
}
