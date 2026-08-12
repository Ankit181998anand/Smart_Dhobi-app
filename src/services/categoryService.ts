import apiClient from './apiClient';

export interface Category {
  _id: string;
  name: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Subcategory {
  _id: string;
  name: string;
  category: string;
  isActive?: boolean;
  isCustom?: boolean;
  createdByProviderId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export const categoryService = {
  getCategories: async (): Promise<{ success: boolean; data: Category[] }> => {
    const response = await apiClient.get('/categories');
    return response.data;
  },

  getSubcategories: async (categoryId?: string): Promise<{ success: boolean; data: Subcategory[] }> => {
    const response = await apiClient.get('/subcategories', {
      params: categoryId ? { category: categoryId } : {},
    });
    return response.data;
  },
};
