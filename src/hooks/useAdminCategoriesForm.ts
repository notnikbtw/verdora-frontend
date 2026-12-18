import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { adminCategorySchema } from '@/schemas/category.schema';
import { useAllCategories } from '@api/category/category.hooks';
import { z } from 'zod';

export type AdminCategotyFormData = z.infer<typeof adminCategorySchema>;

const DUPLICATE_NAME_MESSAGE = 'A category with this name already exists';

const normalizeCategoryName = (name: string) =>
  name.trim().replace(/\s+/g, ' ').toLocaleLowerCase();

export const useAdminCategoryForm = (editingCategoryId?: number) => {
  const { data: categories } = useAllCategories();
  const form = useForm<AdminCategotyFormData>({
    resolver: zodResolver(adminCategorySchema),
    mode: 'onChange',
    defaultValues: {
      category: '',
      imageUrl: '',
    },
  });

  const name = normalizeCategoryName(
    useWatch({ control: form.control, name: 'category' })
  );
  const isDuplicate =
    name !== '' &&
    categories.some(
      category =>
        category.categoryId !== editingCategoryId &&
        normalizeCategoryName(category.name) === name
    );

  return {
    ...form,
    duplicateNameError: isDuplicate ? DUPLICATE_NAME_MESSAGE : undefined,
  };
};
