import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Edit2,
  ExternalLink,
  Flame,
  Layers,
  MessageCircle,
  Plus,
  PlusCircle,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  Upload,
  Utensils,
  X,
} from 'lucide-react';
import { Badge, Button, Card, Input, Spinner, StateMessage, Textarea, cn, showToast } from '@ury/ui';
import { call, formatCurrency, parseFrappeError } from '@ury/core';
import { useBranchContext } from '../../context/BranchContext';
import SideDrawer from '../../components/layout/SideDrawer';
import { Switch } from '../../components/ui/switch';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { MenuBulkUpload } from '../../components/common/MenuBulkUpload';

interface StoreMenuConfig {
  restaurant_doc_name?: string;
  restaurant_name: string;
  branch: string;
  whatsapp_phone: string;
  default_delivery_fee: number;
  public_menu_url: string;
}

interface MenuCategoryRecord {
  name: string;
  label: string;
  icon: string;
  accepts_meat_point: boolean;
  item_count: number;
}

interface MenuProductRecord {
  row_name: string;
  item: string;
  item_name: string;
  description: string;
  rate: number;
  course: string;
  course_label: string;
  accepts_meat_point: boolean;
  image: string;
  special_dish: number;
  disabled: number;
  addon_items: string[];
}

interface MenuAddonRecord {
  row_name: string;
  item: string;
  item_name: string;
  rate: number;
  disabled: number;
  linked_items: string[];
}

interface MenuManagementPayload {
  menu: { name: string; branch: string; enabled: number };
  store: StoreMenuConfig;
  categories: MenuCategoryRecord[];
  items: MenuProductRecord[];
  addons: MenuAddonRecord[];
}

type ActiveTab = 'products' | 'addons' | 'categories';
type DrawerMode =
  | 'none'
  | 'product'
  | 'addon'
  | 'category'
  | 'store-settings'
  | 'bulk-import';

function parsePriceInput(raw: string): number {
  const normalized = String(raw || '').replace(',', '.').trim();
  const parsed = parseFloat(normalized);
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed * 100) / 100) : NaN;
}

function formatPhonePreview(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  const local = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return raw;
}

export const MenuPage: React.FC = () => {
  const { activeBranchId } = useBranchContext();

  const [activeTab, setActiveTab] = useState<ActiveTab>('products');
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [storeConfig, setStoreConfig] = useState<StoreMenuConfig>({
    restaurant_name: 'Péricles Burger',
    branch: '',
    whatsapp_phone: '',
    default_delivery_fee: 0,
    public_menu_url: '/menu',
  });
  const [categories, setCategories] = useState<MenuCategoryRecord[]>([]);
  const [products, setProducts] = useState<MenuProductRecord[]>([]);
  const [addons, setAddons] = useState<MenuAddonRecord[]>([]);

  const [search, setSearch] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [togglingCode, setTogglingCode] = useState<string | null>(null);
  const [togglingCategory, setTogglingCategory] = useState<string | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const [drawerMode, setDrawerMode] = useState<DrawerMode>('none');
  const [saving, setSaving] = useState<boolean>(false);
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);
  const [deletingCode, setDeletingCode] = useState<string | null>(null);

  // Product Drawer Form
  const [editingProductCode, setEditingProductCode] = useState<string | null>(null);
  const [productForm, setProductForm] = useState({
    item_name: '',
    rate: '',
    course: '',
    description: '',
    image: '',
    image_name: '',
    special_dish: false,
    available: true,
    addon_items: [] as string[],
    adding_new_course: false,
    new_course_name: '',
    new_course_accepts_meat_point: false,
  });

  // Add-on Drawer Form
  const [editingAddonCode, setEditingAddonCode] = useState<string | null>(null);
  const [addonForm, setAddonForm] = useState({
    addon_name: '',
    rate: '',
    available: true,
    linked_items: [] as string[],
  });

  // Category Drawer Form
  const [editingCategoryName, setEditingCategoryName] = useState<string | null>(null);
  const [categoryForm, setCategoryForm] = useState({
    course_name: '',
    accepts_meat_point: false,
    icon: '',
  });

  // Store WhatsApp & Delivery Fee Drawer Form
  const [storeForm, setStoreForm] = useState({
    whatsapp_phone: '',
    default_delivery_fee: '0',
  });

  const loadMenuData = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setLoadError(null);
    try {
      const res = await call<any>('ury.ury.api.menu_sync.get_menu_management_data', {
        branch: activeBranchId !== 'all' ? activeBranchId : undefined,
      });
      const payload: MenuManagementPayload = res?.message || res;
      setStoreConfig(payload.store);
      setCategories(payload.categories || []);
      setProducts(payload.items || []);
      setAddons(payload.addons || []);
    } catch (err) {
      setLoadError(parseFrappeError(err, 'Não foi possível carregar os dados do cardápio.'));
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [activeBranchId]);

  useEffect(() => {
    void loadMenuData(true);
  }, [loadMenuData]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((item) => {
      const matchesCategory = categoryFilter === 'all' || item.course === categoryFilter;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        item.item_name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.course_label.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter]);

  const filteredAddons = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return addons;
    return addons.filter((a) => a.item_name.toLowerCase().includes(q));
  }, [addons, search]);

  const defaultBurgerAddons = useMemo(
    () => addons.filter((a) => !a.disabled).map((a) => a.item),
    [addons]
  );

  const courseAcceptsMeatPoint = useCallback(
    (courseKey: string) => {
      const found = categories.find((c) => c.name === courseKey);
      return Boolean(found?.accepts_meat_point);
    },
    [categories]
  );

  const openNewProductDrawer = () => {
    const defaultCourse =
      categoryFilter !== 'all'
        ? categoryFilter
        : categories[0]?.name || '';
    const preselectAddons = courseAcceptsMeatPoint(defaultCourse) ? defaultBurgerAddons : [];
    setEditingProductCode(null);
    setProductForm({
      item_name: '',
      rate: '',
      course: defaultCourse,
      description: '',
      image: '',
      image_name: '',
      special_dish: false,
      available: true,
      addon_items: preselectAddons,
      adding_new_course: categories.length === 0,
      new_course_name: '',
      new_course_accepts_meat_point: false,
    });
    setDrawerMode('product');
  };

  const openEditProductDrawer = (item: MenuProductRecord) => {
    setEditingProductCode(item.item);
    const imgName = item.image ? item.image.split('/').pop()?.split('?')[0] || 'imagem.png' : '';
    setProductForm({
      item_name: item.item_name,
      rate: item.rate.toFixed(2).replace('.', ','),
      course: item.course || '',
      description: item.description || '',
      image: item.image || '',
      image_name: imgName,
      special_dish: Boolean(item.special_dish),
      available: !item.disabled,
      addon_items: [...(item.addon_items || [])],
      adding_new_course: false,
      new_course_name: '',
      new_course_accepts_meat_point: false,
    });
    setDrawerMode('product');
  };

  const openNewAddonDrawer = () => {
    const burgerProductCodes = products
      .filter((p) => p.accepts_meat_point)
      .map((p) => p.item);
    setEditingAddonCode(null);
    setAddonForm({
      addon_name: '',
      rate: '',
      available: true,
      linked_items: burgerProductCodes,
    });
    setDrawerMode('addon');
  };

  const openEditAddonDrawer = (addon: MenuAddonRecord) => {
    setEditingAddonCode(addon.item);
    setAddonForm({
      addon_name: addon.item_name,
      rate: addon.rate.toFixed(2).replace('.', ','),
      available: !addon.disabled,
      linked_items: [...(addon.linked_items || [])],
    });
    setDrawerMode('addon');
  };

  const openNewCategoryDrawer = () => {
    setEditingCategoryName(null);
    setCategoryForm({
      course_name: '',
      accepts_meat_point: false,
      icon: 'Sandwich',
    });
    setDrawerMode('category');
  };

  const openEditCategoryDrawer = (cat: MenuCategoryRecord) => {
    setEditingCategoryName(cat.name);
    setCategoryForm({
      course_name: cat.label,
      accepts_meat_point: cat.accepts_meat_point,
      icon: cat.icon || '',
    });
    setDrawerMode('category');
  };

  const openStoreSettingsDrawer = () => {
    setStoreForm({
      whatsapp_phone: storeConfig.whatsapp_phone || '',
      default_delivery_fee: (storeConfig.default_delivery_fee || 0).toFixed(2).replace('.', ','),
    });
    setDrawerMode('store-settings');
  };

  const closeDrawer = () => {
    if (saving) return;
    setDrawerMode('none');
  };

  const extractFileUrl = (res: any): string | null => {
    if (!res) return null;
    if (typeof res === 'string' && (res.startsWith('/') || res.startsWith('http'))) return res;
    if (typeof res.file_url === 'string' && (res.file_url.startsWith('/') || res.file_url.startsWith('http'))) {
      return res.file_url;
    }
    if (res.message) {
      return extractFileUrl(res.message);
    }
    return null;
  };

  const uploadImageFile = async (file: File): Promise<string> => {
    try {
      const formData = new FormData();
      formData.append('file', file, file.name);
      formData.append('filename', file.name);
      formData.append('file_name', file.name);
      formData.append('is_private', '0');

      const baseUrl = import.meta.env?.VITE_FRAPPE_BASE_URL || '';
      const response = await fetch(`${baseUrl}/api/method/upload_file`, {
        method: 'POST',
        body: formData,
        headers: {
          Accept: 'application/json',
          'X-Frappe-CSRF-Token': (window as any).csrf_token || '',
        },
        credentials: 'include',
      });

      if (response.ok) {
        const resJson = await response.json();
        const url = extractFileUrl(resJson);
        if (url) return url;
      }
    } catch {
      // Fallback to base64 RPC below
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Falha ao ler o arquivo de imagem.'));
      reader.onload = async (event) => {
        const dataUrl = event.target?.result as string;
        if (!dataUrl) {
          reject(new Error('Dados de imagem inválidos.'));
          return;
        }
        try {
          const base64Data = dataUrl.split(',')[1];
          const uploadRes = await call<any>('upload_file', {
            file_name: file.name,
            filename: file.name,
            filedata: base64Data,
            is_private: 0,
          });
          const url = extractFileUrl(uploadRes);
          if (url) resolve(url);
          else reject(new Error('O servidor não retornou o endereço da imagem.'));
        } catch (err) {
          reject(err);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast.error('A imagem deve ter no máximo 5 MB.');
      e.target.value = '';
      return;
    }
    setUploadingImage(true);
    try {
      const fileUrl = await uploadImageFile(file);
      setProductForm((prev) => ({
        ...prev,
        image: fileUrl,
        image_name: file.name,
      }));
      showToast.success('Imagem enviada com sucesso.');
    } catch (err: any) {
      showToast.error(parseFrappeError(err, 'Falha ao enviar a imagem.'));
      e.target.value = '';
    } finally {
      setUploadingImage(false);
    }
  };

  const handleQuickToggleAvailability = async (
    itemCode: string,
    itemLabel: string,
    currentlyDisabled: boolean
  ) => {
    const nextDisabled = currentlyDisabled ? 0 : 1;
    setTogglingCode(itemCode);
    // Optimistic UI update
    setProducts((prev) =>
      prev.map((p) => (p.item === itemCode ? { ...p, disabled: nextDisabled } : p))
    );
    setAddons((prev) =>
      prev.map((a) => (a.item === itemCode ? { ...a, disabled: nextDisabled } : a))
    );

    try {
      await call('ury.ury.api.menu_sync.toggle_menu_item_availability', {
        item_code: itemCode,
        disabled: nextDisabled,
        branch: activeBranchId !== 'all' ? activeBranchId : undefined,
      });
      showToast.success(
        nextDisabled
          ? `“${itemLabel}” marcado como esgotado no PDV e no WhatsApp.`
          : `“${itemLabel}” reativado no PDV e no WhatsApp.`
      );
    } catch (err) {
      // Revert optimistic state
      setProducts((prev) =>
        prev.map((p) => (p.item === itemCode ? { ...p, disabled: currentlyDisabled ? 1 : 0 } : p))
      );
      setAddons((prev) =>
        prev.map((a) => (a.item === itemCode ? { ...a, disabled: currentlyDisabled ? 1 : 0 } : a))
      );
      showToast.error(parseFrappeError(err, 'Não foi possível alterar a disponibilidade.'));
    } finally {
      setTogglingCode(null);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = productForm.item_name.trim();
    if (!cleanName) {
      showToast.error('Informe o nome do produto.');
      return;
    }
    const parsedRate = parsePriceInput(productForm.rate);
    if (Number.isNaN(parsedRate)) {
      showToast.error('Informe um preço válido em reais.');
      return;
    }
    if (productForm.adding_new_course && !productForm.new_course_name.trim()) {
      showToast.error('Informe o nome da nova categoria.');
      return;
    }

    setSaving(true);
    try {
      await call('ury.ury.api.menu_sync.save_menu_product', {
        item_code: editingProductCode || undefined,
        item_name: cleanName,
        rate: parsedRate,
        course: productForm.adding_new_course ? undefined : productForm.course,
        new_course_name: productForm.adding_new_course
          ? productForm.new_course_name.trim()
          : undefined,
        new_course_accepts_meat_point: productForm.new_course_accepts_meat_point ? 1 : 0,
        description: productForm.description.trim(),
        image: productForm.image,
        special_dish: productForm.special_dish ? 1 : 0,
        disabled: productForm.available ? 0 : 1,
        addon_items: JSON.stringify(productForm.addon_items),
        branch: activeBranchId !== 'all' ? activeBranchId : undefined,
      });
      await loadMenuData(false);
      showToast.success(
        editingProductCode
          ? 'Produto atualizado e sincronizado com PDV e WhatsApp.'
          : 'Produto adicionado ao cardápio.'
      );
      setDrawerMode('none');
    } catch (err) {
      showToast.error(parseFrappeError(err, 'Falha ao salvar o produto.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (itemCode: string, itemLabel: string) => {
    if (!window.confirm(`Remover “${itemLabel}” do cardápio?`)) return;
    setDeletingCode(itemCode);
    try {
      await call('ury.ury.api.menu_sync.delete_menu_product', {
        item_code: itemCode,
        branch: activeBranchId !== 'all' ? activeBranchId : undefined,
      });
      await loadMenuData(false);
      showToast.success(`“${itemLabel}” removido do cardápio.`);
    } catch (err) {
      showToast.error(parseFrappeError(err, 'Não foi possível remover o item.'));
    } finally {
      setDeletingCode(null);
    }
  };

  const handleSaveAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = addonForm.addon_name.trim();
    if (!cleanName) {
      showToast.error('Informe o nome do adicional.');
      return;
    }
    const parsedRate = parsePriceInput(addonForm.rate);
    if (Number.isNaN(parsedRate)) {
      showToast.error('Informe um preço válido para o adicional.');
      return;
    }

    setSaving(true);
    try {
      await call('ury.ury.api.menu_sync.save_menu_addon', {
        addon_code: editingAddonCode || undefined,
        addon_name: cleanName,
        rate: parsedRate,
        disabled: addonForm.available ? 0 : 1,
        linked_items: JSON.stringify(addonForm.linked_items),
        branch: activeBranchId !== 'all' ? activeBranchId : undefined,
      });
      await loadMenuData(false);
      showToast.success(
        editingAddonCode
          ? 'Adicional atualizado no PDV e no WhatsApp.'
          : 'Adicional cadastrado com sucesso.'
      );
      setDrawerMode('none');
    } catch (err) {
      showToast.error(parseFrappeError(err, 'Falha ao salvar o adicional.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCategoryMeatPoint = async (cat: MenuCategoryRecord) => {
    const nextVal = !cat.accepts_meat_point;
    setTogglingCategory(cat.name);
    setCategories((prev) =>
      prev.map((c) => (c.name === cat.name ? { ...c, accepts_meat_point: nextVal } : c))
    );
    try {
      await call('ury.ury.api.menu_sync.save_menu_category', {
        existing_name: cat.name,
        course_name: cat.name,
        accepts_meat_point: nextVal ? 1 : 0,
        icon: cat.icon,
      });
      await loadMenuData(false);
      showToast.success(
        nextVal
          ? `Ponto da carne ativado para “${cat.label}”.`
          : `Ponto da carne desativado para “${cat.label}”.`
      );
    } catch (err) {
      setCategories((prev) =>
        prev.map((c) =>
          c.name === cat.name ? { ...c, accepts_meat_point: cat.accepts_meat_point } : c
        )
      );
      showToast.error(parseFrappeError(err, 'Não foi possível atualizar a categoria.'));
    } finally {
      setTogglingCategory(null);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = categoryForm.course_name.trim();
    if (!cleanName) {
      showToast.error('Informe o nome da categoria.');
      return;
    }

    setSaving(true);
    try {
      const targetCourseName =
        editingCategoryName &&
        categories.find((c) => c.name === editingCategoryName)?.label === cleanName
          ? editingCategoryName
          : cleanName;

      await call('ury.ury.api.menu_sync.save_menu_category', {
        existing_name: editingCategoryName || undefined,
        course_name: targetCourseName,
        accepts_meat_point: categoryForm.accepts_meat_point ? 1 : 0,
        icon: categoryForm.icon,
      });
      await loadMenuData(false);
      showToast.success('Categoria salva com sucesso.');
      setDrawerMode('none');
    } catch (err) {
      showToast.error(parseFrappeError(err, 'Falha ao salvar a categoria.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStoreSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const fee = parsePriceInput(storeForm.default_delivery_fee || '0');
    if (Number.isNaN(fee)) {
      showToast.error('Informe uma taxa de entrega válida.');
      return;
    }
    setSaving(true);
    try {
      await call('ury.ury.api.menu_sync.save_store_menu_settings', {
        whatsapp_phone: storeForm.whatsapp_phone.trim(),
        default_delivery_fee: fee,
        branch: activeBranchId !== 'all' ? activeBranchId : undefined,
      });
      await loadMenuData(false);
      showToast.success('WhatsApp e taxa de entrega atualizados no cardápio digital.');
      setDrawerMode('none');
    } catch (err) {
      showToast.error(parseFrappeError(err, 'Falha ao salvar configurações da loja.'));
    } finally {
      setSaving(false);
    }
  };

  const handleBulkUploadParsed = async (
    parsedRows: { name: string; course: string; price: number }[]
  ) => {
    setSaving(true);
    try {
      const res = await call<any>('ury.ury.api.menu_sync.import_menu_items_bulk', {
        rows: JSON.stringify(parsedRows),
        branch: activeBranchId !== 'all' ? activeBranchId : undefined,
      });
      const stats = res?.message || res;
      await loadMenuData(false);
      showToast.success(
        `Importação concluída: ${stats?.created || 0} novos e ${stats?.updated || 0} atualizados.`
      );
      setDrawerMode('none');
    } catch (err) {
      showToast.error(parseFrappeError(err, 'Falha ao importar planilha de itens.'));
    } finally {
      setSaving(false);
    }
  };

  const toggleProductAddonSelection = (addonCode: string) => {
    setProductForm((prev) => ({
      ...prev,
      addon_items: prev.addon_items.includes(addonCode)
        ? prev.addon_items.filter((c) => c !== addonCode)
        : [...prev.addon_items, addonCode],
    }));
  };

  const toggleAddonProductLink = (productCode: string) => {
    setAddonForm((prev) => ({
      ...prev,
      linked_items: prev.linked_items.includes(productCode)
        ? prev.linked_items.filter((c) => c !== productCode)
        : [...prev.linked_items, productCode],
    }));
  };

  const hasWhatsAppConfigured = Boolean(
    String(storeConfig.whatsapp_phone || '').replace(/\D/g, '')
  );

  const drawerTitle =
    drawerMode === 'product'
      ? editingProductCode
        ? 'Editar Produto'
        : 'Novo Produto'
      : drawerMode === 'addon'
        ? editingAddonCode
          ? 'Editar Adicional'
          : 'Novo Adicional'
        : drawerMode === 'category'
          ? editingCategoryName
            ? 'Editar Categoria'
            : 'Nova Categoria'
          : drawerMode === 'store-settings'
            ? 'WhatsApp e Entrega do Cardápio'
            : drawerMode === 'bulk-import'
              ? 'Importar Produtos via CSV'
              : '';

  return (
    <div className="space-y-5 max-w-[1600px] mx-auto">
      {/* Status Strip: Cardápio Único Sincronizado (/pos + /menu) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <div className="flex items-center gap-2 font-semibold text-gray-900">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>Cardápio sincronizado com PDV e WhatsApp</span>
          </div>

          <button
            type="button"
            onClick={openStoreSettingsDrawer}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
              hasWhatsAppConfigured
                ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
            )}
          >
            <MessageCircle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {hasWhatsAppConfigured
                ? `WhatsApp: ${formatPhonePreview(storeConfig.whatsapp_phone)}`
                : 'Configurar WhatsApp de pedidos'}
            </span>
          </button>

          <button
            type="button"
            onClick={openStoreSettingsDrawer}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-200 transition-colors cursor-pointer tabular-nums"
          >
            <Truck className="h-3.5 w-3.5 shrink-0 text-gray-500" />
            <span>
              Entrega:{' '}
              {storeConfig.default_delivery_fee > 0
                ? formatCurrency(storeConfig.default_delivery_fee)
                : 'Grátis / A combinar'}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDrawerMode('bulk-import')}
            className="h-8 text-xs font-medium text-gray-600 border-gray-200"
          >
            <Upload className="w-3.5 h-3.5 mr-1.5" />
            <span>Importar CSV</span>
          </Button>

          <a
            href={storeConfig.public_menu_url || '/menu'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 bg-gray-50 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-100 hover:text-gray-900 transition-colors"
          >
            <span>Abrir Cardápio Digital</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Navigation Tabs + Primary Toolbar (3 core controls on Products view) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Seções do cardápio"
          className="inline-flex items-center rounded-lg bg-gray-100 p-1 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'products'}
            onClick={() => setActiveTab('products')}
            className={cn(
              'inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer',
              activeTab === 'products'
                ? 'bg-white text-gray-900 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            )}
          >
            <Utensils className="w-4 h-4" />
            <span>Produtos</span>
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-600 tabular-nums">
              {products.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'addons'}
            onClick={() => setActiveTab('addons')}
            className={cn(
              'inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer',
              activeTab === 'addons'
                ? 'bg-white text-gray-900 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            )}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Adicionais</span>
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-600 tabular-nums">
              {addons.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'categories'}
            onClick={() => setActiveTab('categories')}
            className={cn(
              'inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer',
              activeTab === 'categories'
                ? 'bg-white text-gray-900 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            )}
          >
            <Layers className="w-4 h-4" />
            <span>Categorias</span>
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-600 tabular-nums">
              {categories.length}
            </span>
          </button>
        </div>

        {/* Enxuto: Busca + Filtro de Categoria + Ação Principal */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {activeTab !== 'categories' && (
            <div className="relative w-full sm:w-60">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <Input
                type="search"
                placeholder={
                  activeTab === 'products'
                    ? 'Buscar produto ou ingrediente...'
                    : 'Buscar adicional...'
                }
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Buscar no cardápio"
                className="pl-9 bg-white border-gray-200 w-full h-9"
              />
            </div>
          )}

          {activeTab === 'products' && (
            <div className="w-full sm:w-52">
              <SearchableSelect
                id="category-filter"
                value={categoryFilter}
                options={[
                  { value: 'all', label: 'Todas as Categorias' },
                  ...categories.map((c) => ({ value: c.name, label: c.label })),
                ]}
                placeholder="Filtrar categoria..."
                onChange={(_, val) => setCategoryFilter(val || 'all')}
              />
            </div>
          )}

          {activeTab === 'products' && (
            <Button
              type="button"
              onClick={openNewProductDrawer}
              className="bg-primary hover:bg-primary/90 text-white font-semibold flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap h-9 px-4"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Produto</span>
            </Button>
          )}

          {activeTab === 'addons' && (
            <Button
              type="button"
              onClick={openNewAddonDrawer}
              className="bg-primary hover:bg-primary/90 text-white font-semibold flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap h-9 px-4"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Adicional</span>
            </Button>
          )}

          {activeTab === 'categories' && (
            <Button
              type="button"
              onClick={openNewCategoryDrawer}
              className="bg-primary hover:bg-primary/90 text-white font-semibold flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap h-9 px-4"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Categoria</span>
            </Button>
          )}
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="py-20 flex items-center justify-center bg-white rounded-xl border border-gray-200 shadow-xs">
          <Spinner className="w-8 h-8 text-primary" />
        </div>
      ) : loadError ? (
        <Card className="p-8 bg-white border border-gray-200 rounded-xl">
          <StateMessage
            variant="error"
            title="Falha ao carregar o cardápio"
            description={loadError}
            actionLabel="Tentar novamente"
            onAction={() => void loadMenuData(true)}
          />
        </Card>
      ) : activeTab === 'products' ? (
        filteredProducts.length === 0 ? (
          <Card className="p-12 bg-white border border-gray-200 rounded-xl">
            <StateMessage
              variant="empty"
              title={
                search || categoryFilter !== 'all'
                  ? 'Nenhum produto encontrado para este filtro'
                  : 'Nenhum produto cadastrado no cardápio'
              }
              description={
                search || categoryFilter !== 'all'
                  ? 'Limpe a busca ou troque a categoria selecionada para ver todos os produtos.'
                  : 'Cadastre os lanches, porções e bebidas da loja. Tudo ficará disponível imediatamente no PDV e no WhatsApp.'
              }
              actionLabel={
                search || categoryFilter !== 'all' ? 'Limpar filtros' : 'Novo Produto'
              }
              onAction={() => {
                if (search || categoryFilter !== 'all') {
                  setSearch('');
                  setCategoryFilter('all');
                } else {
                  openNewProductDrawer();
                }
              }}
            />
          </Card>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="divide-y divide-gray-100 p-3 sm:hidden">
              {filteredProducts.map((item) => {
                const isPaused = Boolean(item.disabled);
                const isBusy = togglingCode === item.item;

                return (
                  <article key={item.row_name || item.item} className="space-y-3 py-3 first:pt-0 last:pb-0">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
                        {item.image ? (
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => setPreviewImageUrl(item.image)}
                            aria-label={`Ampliar foto do ${item.item_name}`}
                            className="h-full min-h-0 w-full rounded-none p-0 focus-visible:ring-inset focus-visible:ring-offset-0"
                          >
                            <img
                              src={item.image}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover"
                            />
                          </Button>
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <Utensils className="h-5 w-5 text-gray-500" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3 className={cn(
                            'min-w-0 flex-1 font-semibold text-gray-900',
                            isPaused && 'line-through text-gray-500'
                          )}>
                            {item.item_name}
                          </h3>
                          <span className="shrink-0 font-bold text-gray-900 tabular-nums">
                            {formatCurrency(item.rate)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-gray-600">
                          {item.course_label || 'Geral'}
                          {item.accepts_meat_point && ' · Ponto da carne'}
                          {item.addon_items.length > 0 &&
                            ` · ${item.addon_items.length} ${
                              item.addon_items.length === 1 ? 'adicional' : 'adicionais'
                            }`}
                        </p>
                        {item.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-gray-600">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-h-11 items-center gap-2">
                        <span className={cn(
                          'text-xs font-semibold',
                          isPaused ? 'text-red-700' : 'text-emerald-700'
                        )}>
                          {isPaused ? 'Esgotado' : 'Disponível'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() =>
                            void handleQuickToggleAvailability(
                              item.item,
                              item.item_name,
                              isPaused
                            )
                          }
                          aria-pressed={!isPaused}
                          aria-label={
                            isPaused
                              ? `Ativar ${item.item_name}`
                              : `Pausar ${item.item_name} como esgotado`
                          }
                          className="min-h-11 px-3 text-gray-700"
                        >
                          {isPaused ? 'Ativar' : 'Pausar'}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => openEditProductDrawer(item)}
                          aria-label={`Editar ${item.item_name}`}
                          className="min-h-11 gap-1.5 px-3 text-gray-700"
                        >
                          <Edit2 className="h-4 w-4" aria-hidden="true" />
                          Editar
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={deletingCode === item.item}
                          onClick={() => void handleDeleteItem(item.item, item.item_name)}
                          aria-label={`Remover ${item.item_name}`}
                          className="min-h-11 gap-1.5 px-3 text-red-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          Remover
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-sm text-gray-700">
                <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500 font-semibold tracking-wider">
                  <tr>
                    <th className="px-4 sm:px-6 py-3.5">Produto</th>
                    <th className="px-4 py-3.5 hidden md:table-cell">Categoria</th>
                    <th className="px-4 py-3.5 hidden lg:table-cell">Personalização</th>
                    <th className="px-4 py-3.5 text-right">Preço</th>
                    <th className="px-4 py-3.5 text-center">Status de Venda</th>
                    <th className="px-4 sm:px-6 py-3.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredProducts.map((item) => {
                    const isPaused = Boolean(item.disabled);
                    const isBusy = togglingCode === item.item;
                    return (
                      <tr
                        key={item.row_name || item.item}
                        className={cn(
                          'transition-colors hover:bg-gray-50/70',
                          isPaused && 'bg-gray-50/60'
                        )}
                      >
                        <td className="px-4 sm:px-6 py-3.5">
                          <div className="flex items-start sm:items-center gap-3">
                            <div className="w-11 h-11 rounded-lg bg-gray-100 flex items-center justify-center shrink-0 overflow-hidden border border-gray-200">
                              {item.image ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  onClick={() => setPreviewImageUrl(item.image)}
                                  aria-label={`Ampliar foto do ${item.item_name}`}
                                  className="h-full min-h-0 w-full rounded-none p-0 focus-visible:ring-inset focus-visible:ring-offset-0"
                                >
                                  <img
                                    src={item.image}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    className="h-full w-full object-cover transition-opacity hover:opacity-90"
                                  />
                                </Button>
                              ) : (
                                <Utensils className="w-4 h-4 text-gray-400" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={cn(
                                    'font-semibold text-gray-900',
                                    isPaused && 'line-through text-gray-500'
                                  )}
                                >
                                  {item.item_name}
                                </span>
                                {Boolean(item.special_dish) && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                    <Sparkles className="w-3 h-3" />
                                    Destaque
                                  </span>
                                )}
                              </div>
                              {item.description ? (
                                <p className="text-xs text-gray-500 line-clamp-1 mt-0.5 max-w-md">
                                  {item.description}
                                </p>
                              ) : (
                                <p className="text-xs text-gray-400 mt-0.5 md:hidden">
                                  {item.course_label}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 hidden md:table-cell">
                          <Badge
                            variant="outline"
                            className="border-gray-200 bg-gray-50 text-gray-700 text-xs font-medium"
                          >
                            {item.course_label || 'Geral'}
                          </Badge>
                        </td>

                        <td className="px-4 py-3.5 hidden lg:table-cell">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-gray-600">
                            {item.accepts_meat_point && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2 py-0.5 font-medium text-orange-800">
                                <Flame className="w-3 h-3" />
                                Ponto da carne
                              </span>
                            )}
                            {item.addon_items.length > 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 font-medium text-gray-700 tabular-nums">
                                +{item.addon_items.length}{' '}
                                {item.addon_items.length === 1 ? 'adicional' : 'adicionais'}
                              </span>
                            ) : (
                              !item.accepts_meat_point && (
                                <span className="text-gray-400">Padrão</span>
                              )
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right font-bold text-gray-900 tabular-nums whitespace-nowrap">
                          {formatCurrency(item.rate)}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-center gap-2">
                            <Switch
                              checked={!isPaused}
                              disabled={isBusy}
                              onCheckedChange={() =>
                                void handleQuickToggleAvailability(
                                  item.item,
                                  item.item_name,
                                  isPaused
                                )
                              }
                              aria-label={
                                isPaused
                                  ? `Ativar ${item.item_name}`
                                  : `Pausar ${item.item_name} como esgotado`
                              }
                            />
                            <span
                              className={cn(
                                'text-xs font-semibold min-w-[72px]',
                                isPaused ? 'text-red-700' : 'text-emerald-700'
                              )}
                            >
                              {isPaused ? 'Esgotado' : 'Disponível'}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 sm:px-6 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditProductDrawer(item)}
                              aria-label={`Editar ${item.item_name}`}
                              title="Editar produto"
                              className="text-gray-500 hover:text-primary h-8 w-8 p-0"
                            >
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={deletingCode === item.item}
                              onClick={() => void handleDeleteItem(item.item, item.item_name)}
                              aria-label={`Remover ${item.item_name}`}
                              title="Remover do cardápio"
                              className="text-gray-400 hover:text-red-600 h-8 w-8 p-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : activeTab === 'addons' ? (
        filteredAddons.length === 0 ? (
          <Card className="p-12 bg-white border border-gray-200 rounded-xl">
            <StateMessage
              variant="empty"
              title="Nenhum adicional cadastrado"
              description="Cadastre itens extras pagos (como Bacon, Carne extra ou Cheddar) para liberar a escolha no PDV e no Cardápio Digital."
              actionLabel="Novo Adicional"
              onAction={openNewAddonDrawer}
            />
          </Card>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-700">
                <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500 font-semibold tracking-wider">
                  <tr>
                    <th className="px-6 py-3.5">Adicional</th>
                    <th className="px-4 py-3.5">Produtos Vinculados</th>
                    <th className="px-4 py-3.5 text-right">Valor Extra</th>
                    <th className="px-4 py-3.5 text-center">Status de Venda</th>
                    <th className="px-6 py-3.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredAddons.map((addon) => {
                    const isPaused = Boolean(addon.disabled);
                    const isBusy = togglingCode === addon.item;
                    return (
                      <tr
                        key={addon.row_name || addon.item}
                        className={cn(
                          'transition-colors hover:bg-gray-50/70',
                          isPaused && 'bg-gray-50/60'
                        )}
                      >
                        <td className="px-6 py-3.5 font-semibold text-gray-900">
                          <span className={cn(isPaused && 'line-through text-gray-500')}>
                            {addon.item_name}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-gray-600 tabular-nums">
                          {addon.linked_items.length > 0 ? (
                            <span>
                              Disponível em <strong>{addon.linked_items.length}</strong>{' '}
                              {addon.linked_items.length === 1 ? 'produto' : 'produtos'}
                            </span>
                          ) : (
                            <span className="text-amber-700">
                              Nenhum produto marcado — clique em editar para vincular
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold text-gray-900 tabular-nums whitespace-nowrap">
                          + {formatCurrency(addon.rate)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-center gap-2">
                            <Switch
                              checked={!isPaused}
                              disabled={isBusy}
                              onCheckedChange={() =>
                                void handleQuickToggleAvailability(
                                  addon.item,
                                  addon.item_name,
                                  isPaused
                                )
                              }
                              aria-label={
                                isPaused
                                  ? `Ativar adicional ${addon.item_name}`
                                  : `Pausar adicional ${addon.item_name}`
                              }
                            />
                            <span
                              className={cn(
                                'text-xs font-semibold min-w-[72px]',
                                isPaused ? 'text-red-700' : 'text-emerald-700'
                              )}
                            >
                              {isPaused ? 'Esgotado' : 'Disponível'}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditAddonDrawer(addon)}
                              aria-label={`Editar adicional ${addon.item_name}`}
                              className="text-gray-500 hover:text-primary h-8 w-8 p-0"
                            >
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={deletingCode === addon.item}
                              onClick={() => void handleDeleteItem(addon.item, addon.item_name)}
                              aria-label={`Remover adicional ${addon.item_name}`}
                              className="text-gray-400 hover:text-red-600 h-8 w-8 p-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        /* Categories View */
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
          {categories.length === 0 ? (
            <div className="p-12">
              <StateMessage
                variant="empty"
                title="Nenhuma categoria cadastrada"
                description="Crie categorias como Hambúrgueres, Porções e Bebidas para organizar o cardápio."
                actionLabel="Nova Categoria"
                onAction={openNewCategoryDrawer}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-700">
                <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500 font-semibold tracking-wider">
                  <tr>
                    <th className="px-6 py-3.5">Categoria</th>
                    <th className="px-4 py-3.5 text-center">Produtos</th>
                    <th className="px-4 py-3.5 text-center">Pedir Ponto da Carne</th>
                    <th className="px-6 py-3.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {categories.map((cat) => (
                    <tr key={cat.name} className="hover:bg-gray-50/70 transition-colors">
                      <td className="px-6 py-3.5 font-semibold text-gray-900">
                        <div className="flex items-center gap-2.5">
                          <Tag className="w-4 h-4 text-gray-400 shrink-0" />
                          <span>{cat.label}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center tabular-nums">
                        <Badge variant="outline" className="border-gray-200 bg-gray-50 text-gray-700">
                          {cat.item_count} {cat.item_count === 1 ? 'item' : 'itens'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-center gap-2">
                          <Switch
                            checked={cat.accepts_meat_point}
                            disabled={togglingCategory === cat.name}
                            onCheckedChange={() => void handleToggleCategoryMeatPoint(cat)}
                            aria-label={`Alternar ponto da carne em ${cat.label}`}
                          />
                          <span className="text-xs font-medium text-gray-600 min-w-[96px]">
                            {cat.accepts_meat_point ? 'Sim (Hambúrguer)' : 'Não'}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditCategoryDrawer(cat)}
                          aria-label={`Editar categoria ${cat.label}`}
                          className="text-gray-500 hover:text-primary h-8 w-8 p-0"
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Drawer: Add / Edit Product */}
      <SideDrawer
        isOpen={drawerMode === 'product'}
        onClose={closeDrawer}
        title={drawerTitle}
      >
        <form onSubmit={handleSaveProduct} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="prod-name" className="block font-semibold text-gray-700 mb-1.5">
                Nome do Produto <span className="text-red-500">*</span>
              </label>
              <Input
                id="prod-name"
                value={productForm.item_name}
                onChange={(e) => setProductForm((p) => ({ ...p, item_name: e.target.value }))}
                placeholder="Ex.: Duplo Cheddar Bacon"
                required
              />
            </div>

            <div>
              <label htmlFor="prod-rate" className="block font-semibold text-gray-700 mb-1.5">
                Preço (R$) <span className="text-red-500">*</span>
              </label>
              <Input
                id="prod-rate"
                inputMode="decimal"
                value={productForm.rate}
                onChange={(e) => setProductForm((p) => ({ ...p, rate: e.target.value }))}
                placeholder="34,90"
                required
                className="tabular-nums font-semibold"
              />
            </div>
          </div>

          {/* Category Select or Inline Creation */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="prod-course" className="font-semibold text-gray-700">
                Categoria
              </label>
              <button
                type="button"
                onClick={() =>
                  setProductForm((p) => ({
                    ...p,
                    adding_new_course: !p.adding_new_course,
                  }))
                }
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                {productForm.adding_new_course ? 'Escolher existente' : '+ Nova categoria'}
              </button>
            </div>

            {productForm.adding_new_course ? (
              <div className="space-y-2.5 rounded-lg border border-gray-200 bg-gray-50 p-3">
                <Input
                  value={productForm.new_course_name}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, new_course_name: e.target.value }))
                  }
                  placeholder="Nome da categoria (ex.: Combos Artesanais)"
                />
                <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-gray-700">
                  <Switch
                    checked={productForm.new_course_accepts_meat_point}
                    onCheckedChange={(checked) =>
                      setProductForm((p) => ({
                        ...p,
                        new_course_accepts_meat_point: checked,
                      }))
                    }
                  />
                  <span>Perguntar ponto da carne nesta categoria</span>
                </label>
              </div>
            ) : (
              <SearchableSelect
                id="prod-course"
                value={productForm.course}
                onChange={(_, value) => {
                  const nextCourse = value || '';
                  setProductForm((prev) => ({
                    ...prev,
                    course: nextCourse,
                    addon_items:
                      !editingProductCode && courseAcceptsMeatPoint(nextCourse)
                        ? defaultBurgerAddons
                        : prev.addon_items,
                  }));
                }}
                options={[
                  { value: '', label: 'Sem categoria específica' },
                  ...categories.map((c) => ({ value: c.name, label: c.label })),
                ]}
                placeholder="Selecione a categoria..."
              />
            )}
          </div>

          {/* Description / Ingredients */}
          <div>
            <label htmlFor="prod-desc" className="block font-semibold text-gray-700 mb-1.5">
              Descrição / Ingredientes
            </label>
            <Textarea
              id="prod-desc"
              rows={2}
              value={productForm.description}
              onChange={(e) => setProductForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Ex.: Pão brioche selado na manteiga, 2 blends de 120g, cheddar inglês e bacon crocante."
            />
          </div>

          {/* Image Upload */}
          <div>
            <span className="block font-semibold text-gray-700 mb-1.5">Foto do Produto</span>
            <div className="flex items-center gap-3">
              {productForm.image ? (
                <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 p-2 flex-1 min-w-0">
                  <img
                    src={productForm.image}
                    alt="Prévia"
                    className="h-11 w-11 rounded-md object-cover shrink-0 border border-gray-200"
                  />
                  <span className="text-xs font-medium text-gray-700 truncate flex-1">
                    {productForm.image_name || 'Foto selecionada'}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setProductForm((p) => ({ ...p, image: '', image_name: '' }))
                    }
                    className="h-7 px-2 text-xs text-red-600 hover:text-red-700"
                  >
                    Remover
                  </Button>
                </div>
              ) : (
                <label
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 py-3 text-xs font-semibold text-gray-600 hover:border-primary hover:text-primary transition-colors cursor-pointer w-full',
                    uploadingImage && 'opacity-60 pointer-events-none'
                  )}
                >
                  {uploadingImage ? (
                    <>
                      <Spinner className="w-4 h-4 text-primary" />
                      <span>Enviando imagem...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>Enviar foto (JPG, PNG ou WebP até 5 MB)</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingImage}
                    onChange={handleImageFileChange}
                  />
                </label>
              )}
            </div>
          </div>

          {/* Add-ons Checklist */}
          {addons.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-gray-700">
                  Adicionais permitidos neste produto
                </span>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setProductForm((p) => ({
                        ...p,
                        addon_items: addons.map((a) => a.item),
                      }))
                    }
                    className="font-medium text-primary hover:underline cursor-pointer"
                  >
                    Marcar todos
                  </button>
                  <span className="text-gray-300">·</span>
                  <button
                    type="button"
                    onClick={() => setProductForm((p) => ({ ...p, addon_items: [] }))}
                    className="font-medium text-gray-500 hover:underline cursor-pointer"
                  >
                    Limpar
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto rounded-lg border border-gray-200 p-2.5 bg-gray-50/50">
                {addons.map((addon) => {
                  const checked = productForm.addon_items.includes(addon.item);
                  return (
                    <button
                      key={addon.item}
                      type="button"
                      onClick={() => toggleProductAddonSelection(addon.item)}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer',
                        checked
                          ? 'border-primary bg-primary/5 text-gray-900 font-semibold'
                          : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                      )}
                    >
                      <span className="truncate">{addon.item_name}</span>
                      <span className="inline-flex items-center gap-1 shrink-0 tabular-nums text-gray-500">
                        +{formatCurrency(addon.rate)}
                        {checked && <Check className="w-3.5 h-3.5 text-primary" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Flags */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-gray-200 bg-gray-50/70 px-3.5 py-2.5">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <Switch
                checked={productForm.special_dish}
                onCheckedChange={(checked) =>
                  setProductForm((p) => ({ ...p, special_dish: checked }))
                }
              />
              <span className="text-xs font-semibold text-gray-700">
                Destacar em “Mais pedidos”
              </span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <Switch
                checked={productForm.available}
                onCheckedChange={(checked) =>
                  setProductForm((p) => ({ ...p, available: checked }))
                }
              />
              <span className="text-xs font-semibold text-gray-700">
                Disponível para venda
              </span>
            </label>
          </div>

          <div className="pt-4 flex justify-end gap-2.5 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={closeDrawer} disabled={saving}>
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving || uploadingImage}
              className="bg-primary hover:bg-primary/90 text-white font-semibold"
            >
              {saving
                ? 'Salvando...'
                : editingProductCode
                  ? 'Salvar Alterações'
                  : 'Cadastrar Produto'}
            </Button>
          </div>
        </form>
      </SideDrawer>

      {/* Drawer: Add / Edit Add-on */}
      <SideDrawer
        isOpen={drawerMode === 'addon'}
        onClose={closeDrawer}
        title={drawerTitle}
      >
        <form onSubmit={handleSaveAddon} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="addon-name" className="block font-semibold text-gray-700 mb-1.5">
                Nome do Adicional <span className="text-red-500">*</span>
              </label>
              <Input
                id="addon-name"
                value={addonForm.addon_name}
                onChange={(e) => setAddonForm((p) => ({ ...p, addon_name: e.target.value }))}
                placeholder="Ex.: Bacon crocante"
                required
              />
            </div>

            <div>
              <label htmlFor="addon-rate" className="block font-semibold text-gray-700 mb-1.5">
                Valor (R$) <span className="text-red-500">*</span>
              </label>
              <Input
                id="addon-rate"
                inputMode="decimal"
                value={addonForm.rate}
                onChange={(e) => setAddonForm((p) => ({ ...p, rate: e.target.value }))}
                placeholder="8,00"
                required
                className="tabular-nums font-semibold"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer rounded-lg border border-gray-200 bg-gray-50/70 px-3.5 py-2.5">
            <Switch
              checked={addonForm.available}
              onCheckedChange={(checked) =>
                setAddonForm((p) => ({ ...p, available: checked }))
              }
            />
            <span className="text-xs font-semibold text-gray-700">
              Disponível para venda no PDV e no Cardápio Digital
            </span>
          </label>

          {products.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-gray-700">
                  Liberar este adicional em quais produtos?
                </span>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setAddonForm((p) => ({
                        ...p,
                        linked_items: products
                          .filter((prod) => prod.accepts_meat_point)
                          .map((prod) => prod.item),
                      }))
                    }
                    className="font-medium text-primary hover:underline cursor-pointer"
                  >
                    Só hambúrgueres
                  </button>
                  <span className="text-gray-300">·</span>
                  <button
                    type="button"
                    onClick={() =>
                      setAddonForm((p) => ({
                        ...p,
                        linked_items: products.map((prod) => prod.item),
                      }))
                    }
                    className="font-medium text-gray-600 hover:underline cursor-pointer"
                  >
                    Todos
                  </button>
                  <span className="text-gray-300">·</span>
                  <button
                    type="button"
                    onClick={() => setAddonForm((p) => ({ ...p, linked_items: [] }))}
                    className="font-medium text-gray-500 hover:underline cursor-pointer"
                  >
                    Nenhum
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 max-h-52 overflow-y-auto rounded-lg border border-gray-200 p-2.5 bg-gray-50/50">
                {products.map((prod) => {
                  const checked = addonForm.linked_items.includes(prod.item);
                  return (
                    <button
                      key={prod.item}
                      type="button"
                      onClick={() => toggleAddonProductLink(prod.item)}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs transition-colors cursor-pointer',
                        checked
                          ? 'border-primary bg-primary/5 text-gray-900 font-semibold'
                          : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                      )}
                    >
                      <span className="truncate">
                        {prod.item_name}{' '}
                        <span className="font-normal text-gray-400">
                          · {prod.course_label}
                        </span>
                      </span>
                      {checked && <Check className="w-4 h-4 text-primary shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-4 flex justify-end gap-2.5 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={closeDrawer} disabled={saving}>
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-primary hover:bg-primary/90 text-white font-semibold"
            >
              {saving
                ? 'Salvando...'
                : editingAddonCode
                  ? 'Salvar Adicional'
                  : 'Cadastrar Adicional'}
            </Button>
          </div>
        </form>
      </SideDrawer>

      {/* Drawer: Add / Edit Category */}
      <SideDrawer
        isOpen={drawerMode === 'category'}
        onClose={closeDrawer}
        title={drawerTitle}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4 text-sm">
          <div>
            <label htmlFor="cat-name" className="block font-semibold text-gray-700 mb-1.5">
              Nome da Categoria <span className="text-red-500">*</span>
            </label>
            <Input
              id="cat-name"
              value={categoryForm.course_name}
              onChange={(e) =>
                setCategoryForm((p) => ({ ...p, course_name: e.target.value }))
              }
              placeholder="Ex.: Hambúrgueres Artesanais"
              required
            />
          </div>

          <label className="flex items-start gap-3 cursor-pointer rounded-lg border border-gray-200 bg-gray-50 p-3.5">
            <Switch
              checked={categoryForm.accepts_meat_point}
              onCheckedChange={(checked) =>
                setCategoryForm((p) => ({ ...p, accepts_meat_point: checked }))
              }
              className="mt-0.5"
            />
            <div>
              <span className="block text-sm font-semibold text-gray-800">
                Perguntar Ponto da Carne
              </span>
              <span className="block text-xs text-gray-500 mt-0.5">
                Exibe as opções Mal passado, Ao ponto e Bem passado no PDV e no Cardápio Digital.
              </span>
            </div>
          </label>

          <div className="pt-4 flex justify-end gap-2.5 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={closeDrawer} disabled={saving}>
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-primary hover:bg-primary/90 text-white font-semibold"
            >
              {saving ? 'Salvando...' : 'Salvar Categoria'}
            </Button>
          </div>
        </form>
      </SideDrawer>

      {/* Drawer: Store WhatsApp & Default Delivery Fee */}
      <SideDrawer
        isOpen={drawerMode === 'store-settings'}
        onClose={closeDrawer}
        title={drawerTitle}
      >
        <form onSubmit={handleSaveStoreSettings} className="space-y-4 text-sm">
          <div>
            <label htmlFor="store-whatsapp" className="block font-semibold text-gray-700 mb-1.5">
              WhatsApp Oficial de Pedidos (com DDD)
            </label>
            <Input
              id="store-whatsapp"
              type="tel"
              value={storeForm.whatsapp_phone}
              onChange={(e) =>
                setStoreForm((p) => ({ ...p, whatsapp_phone: e.target.value }))
              }
              placeholder="Ex.: (11) 99999-9999"
            />
            <p className="text-xs text-gray-500 mt-1">
              Número para onde os pedidos montados pelos clientes em <code>/menu</code> serão enviados.
            </p>
          </div>

          <div>
            <label htmlFor="store-fee" className="block font-semibold text-gray-700 mb-1.5">
              Taxa de Entrega Padrão (R$)
            </label>
            <Input
              id="store-fee"
              inputMode="decimal"
              value={storeForm.default_delivery_fee}
              onChange={(e) =>
                setStoreForm((p) => ({ ...p, default_delivery_fee: e.target.value }))
              }
              placeholder="0,00"
              className="tabular-nums font-semibold"
            />
            <p className="text-xs text-gray-500 mt-1">
              Exibida automaticamente no resumo de entrega do Cardápio Digital e sugerida no PDV. Use 0 para entrega grátis.
            </p>
          </div>

          <div className="pt-4 flex justify-end gap-2.5 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={closeDrawer} disabled={saving}>
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-primary hover:bg-primary/90 text-white font-semibold"
            >
              {saving ? 'Salvando...' : 'Salvar Configurações'}
            </Button>
          </div>
        </form>
      </SideDrawer>

      {/* Drawer: Bulk CSV Import */}
      <SideDrawer
        isOpen={drawerMode === 'bulk-import'}
        onClose={closeDrawer}
        title={drawerTitle}
      >
        <div className="space-y-4 text-sm">
          <p className="text-gray-600">
            Envie uma planilha CSV com colunas de nome, categoria e preço para cadastrar ou atualizar vários produtos de uma só vez no cardápio principal.
          </p>
          <MenuBulkUpload
            onItemsParsed={handleBulkUploadParsed}
            title="Arquivo CSV do Cardápio"
            subtitle="Selecione ou arraste sua planilha .csv"
          />
        </div>
      </SideDrawer>

      {/* Lightbox Image Preview */}
      {previewImageUrl &&
        createPortal(
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-xs z-[9999] flex items-center justify-center p-4"
            onClick={() => setPreviewImageUrl(null)}
          >
            <div
              className="relative max-w-3xl max-h-[85vh] flex items-center justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setPreviewImageUrl(null)}
                className="absolute top-3 right-3 p-1.5 bg-black/60 hover:bg-black/80 text-white rounded-full transition-colors shadow-md z-10 cursor-pointer"
                aria-label="Fechar pré-visualização"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={previewImageUrl}
                alt="Foto do produto"
                className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl select-none"
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default MenuPage;
