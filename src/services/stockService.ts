import { stockRepository } from '../repositories/stockRepository.js';
import { suitcaseRepository } from '../repositories/suitcaseRepository.js';
import { NotFoundException } from '../errors/NotFoundException.js';
import { BadRequestException } from '../errors/BadRequestException.js';
import { ErrorMessages } from '../constants/errorMessages.js';

export const stockService = {
  async getVariantStock(variantId: string, requiredQuantity?: number) {
    const variant = await suitcaseRepository.findVariantById(variantId);
    if (!variant) {
      throw new NotFoundException(`Suitcase variant with id ${variantId} not found`);
    }

    const stock = await stockRepository.findByVariantId(variantId);
    if (!stock) {
      throw new NotFoundException(`Stock record for variant ${variantId} not found`);
    }

    const available = stock.inStock - stock.reserved;

    if (requiredQuantity !== undefined && available < requiredQuantity) {
      throw new BadRequestException(
        `Insufficient stock for "${variant.model.title}" (${variant.color}, ${variant.size}). Available: ${available}, requested: ${requiredQuantity}`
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

    const stockInfo = await this.getVariantStock(variantId, quantity);

    if (stockInfo.inStock < quantity) {
      throw new BadRequestException(
        `Cannot remove ${quantity} items. Current inStock: ${stockInfo.inStock}`
      );
    }

    return await stockRepository.decrementStock(variantId, quantity);
  },
};