import { stockRepository as defaultStockRepository } from '../repositories/stockRepository.js';
import { suitcaseRepository as defaultSuitcaseRepository } from '../repositories/suitcaseRepository.js';

import { NotFoundException } from '../errors/NotFoundException.js';
import { BadRequestException } from '../errors/BadRequestException.js';

export interface StockServiceDeps {
  stockRepository: typeof defaultStockRepository;
  suitcaseRepository: typeof defaultSuitcaseRepository;
}

const defaultDeps: StockServiceDeps = {
  stockRepository: defaultStockRepository,
  suitcaseRepository: defaultSuitcaseRepository,
};

export function createStockService(deps: StockServiceDeps = defaultDeps) {
  const { stockRepository, suitcaseRepository } = deps;

  return {
    async getVariantStock(variantId: string, requiredQuantity?: number) {
      const variant = await suitcaseRepository.findVariantById(variantId);
      if (!variant) {
        throw new NotFoundException(`Suitcase variant with id ${variantId} not found`);
      }

      const stock = await stockRepository.findByVariantId(variantId);
      if (!stock) {
        throw new NotFoundException(`Stock record for variant ${variantId} not found`);
      }

      const available = Math.max(0, stock.inStock - stock.reserved);

      if (requiredQuantity !== undefined && available < requiredQuantity) {
        throw new BadRequestException(
          `Insufficient stock for "${variant.model.title}" (${variant.color}, ${variant.size}). Available: ${available}, requested: ${requiredQuantity}`,
        );
      }

      return {
        variantId: stock.variantId,
        sku: variant.sku,
        inStock: stock.inStock,
        reserved: stock.reserved,
        available,
        hasEnough: requiredQuantity !== undefined ? available >= requiredQuantity : available > 0,
      };
    },

    async getStocksByVariantIds(variantIds: string[]) {
      if (variantIds.length === 0) {
        return [];
      }

      const stocks = await stockRepository.findManyByVariantIds(variantIds);
      return stocks.map((stock) => ({
        ...stock,
        available: Math.max(0, stock.inStock - stock.reserved),
      }));
    },

    async addStock(variantId: string, quantity: number) {
      if (quantity <= 0) {
        throw new BadRequestException('Quantity to add must be greater than 0');
      }

      const variant = await suitcaseRepository.findVariantById(variantId);
      if (!variant) {
        throw new NotFoundException(`Suitcase variant with id ${variantId} not found`);
      }

      const existingStock = await stockRepository.findByVariantId(variantId);
      if (!existingStock) {
        return await stockRepository.createForVariant(variantId, quantity, 0);
      }

      return await stockRepository.incrementStock(variantId, quantity);
    },

    async removeStock(variantId: string, quantity: number) {
      if (quantity <= 0) {
        throw new BadRequestException('Quantity to remove must be greater than 0');
      }

      const variant = await suitcaseRepository.findVariantById(variantId);
      if (!variant) {
        throw new NotFoundException(`Suitcase variant with id ${variantId} not found`);
      }

      // Атомарное списание в репозитории: WHERE variantId = ... AND (inStock - reserved) >= quantity
      const updated = await stockRepository.decrementStock(variantId, quantity);
      if (!updated) {
        const stock = await stockRepository.findByVariantId(variantId);
        if (!stock) {
          throw new NotFoundException(`Stock record for variant ${variantId} not found`);
        }

        const available = Math.max(0, stock.inStock - stock.reserved);
        throw new BadRequestException(
          `Insufficient stock for "${variant.model.title}" (${variant.color}, ${variant.size}). Available: ${available}, requested: ${quantity}`,
        );
      }

      return updated;
    },
  };
}

export const stockService = createStockService();
