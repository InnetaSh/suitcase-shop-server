import { wishlistRepository } from '../repositories/wishlistRepository.js';
import { suitcaseRepository } from '../repositories/suitcaseRepository.js';
import { NotFoundException } from '../errors/NotFoundException.js';
import { ConflictException } from '../errors/ConflictException.js';

export const wishlistService = {
  async getFavorites(userId: string) {
    const favorites = await wishlistRepository.findByUserId(userId);
    return favorites.map((fav) => fav.suitcase);
  },

  async addToFavorites(userId: string, suitcaseId: string) {
    const suitcase = await suitcaseRepository.findById(suitcaseId);
    if (!suitcase) {
      throw new NotFoundException('Suitcase model not found');
    }

    const existing = await wishlistRepository.findByUserAndSuitcase(userId, suitcaseId);
    if (existing) {
      throw new ConflictException('Suitcase is already in your wishlist');
    }

    const favorite = await wishlistRepository.add(userId, suitcaseId);
    return favorite.suitcase;
  },

  async removeFromFavorites(userId: string, suitcaseId: string) {
    const existing = await wishlistRepository.findByUserAndSuitcase(userId, suitcaseId);
    if (!existing) {
      throw new NotFoundException('Suitcase not found in your wishlist');
    }

    await wishlistRepository.remove(userId, suitcaseId);
    return { message: 'Suitcase removed from wishlist' };
  },
};