import type { ProductRepository } from '@domain/products/product.repository';
import type { Product, ProductCategory } from '@domain/products/product.schema';
import { LOCAL_CATALOG_SEED } from './catalog.seed';

export class LocalProductRepository implements ProductRepository {
  async findAll(): Promise<Product[]> {
    return [...LOCAL_CATALOG_SEED].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async findFeatured(limit = 6): Promise<Product[]> {
    return LOCAL_CATALOG_SEED.filter((item) => item.featured)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .slice(0, limit);
  }

  async findByCategory(category: ProductCategory): Promise<Product[]> {
    return LOCAL_CATALOG_SEED.filter((item) => item.category === category).sort(
      (a, b) => a.sortOrder - b.sortOrder
    );
  }

  async findBySlug(slug: string): Promise<Product | null> {
    return LOCAL_CATALOG_SEED.find((item) => item.slug === slug) ?? null;
  }
}
