import { useState, useEffect } from 'react';
import { UserPlus, Phone, MapPin, Loader, ChevronDown } from 'lucide-react';
import { Button, Dialog, DialogContent, Input } from '@ury/ui';

import {
  addCustomer,
  type CreateCustomerData,
  type CustomerSearchResult,
  searchCustomers,
} from '../lib/customer-api';
import { usePOSStore, type Customer } from '../store/pos-store';
import { t } from '../i18n';

export interface CustomerPickerProps {
  value: Customer | null;
  onChange: (customer: Customer | null) => void;
  disabled?: boolean;
  isWalkInAllowed?: boolean;
  isDelivery?: boolean;
}

function NewCustomerForm({
  onClose,
  onSuccess,
  onCustomerCreated,
  isCreatingCustomer: parentIsCreatingCustomer,
  setIsCreatingCustomer: setParentIsCreatingCustomer,
  prefillName = '',
  prefillPhone = '',
  isDelivery = false,
}: {
  onClose: () => void;
  onSuccess?: () => void;
  onCustomerCreated: (customer: Customer) => void;
  isCreatingCustomer?: boolean;
  setIsCreatingCustomer?: React.Dispatch<React.SetStateAction<boolean>>;
  prefillName?: string;
  prefillPhone?: string;
  isDelivery?: boolean;
}) {
  const { customerGroups, territories, fetchCustomerGroups, fetchTerritories } = usePOSStore();
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [apiError, setApiError] = useState('');
  const [localIsCreatingCustomer, setLocalIsCreatingCustomer] = useState(false);
  const isCreatingCustomer = parentIsCreatingCustomer ?? localIsCreatingCustomer;
  const setIsCreatingCustomer = setParentIsCreatingCustomer ?? setLocalIsCreatingCustomer;

  useEffect(() => {
    if (prefillName) setNewCustomerName(prefillName);
    if (prefillPhone) setNewCustomerPhone(prefillPhone);
  }, [prefillName, prefillPhone]);

  useEffect(() => {
    if (!customerGroups.length) {
      fetchCustomerGroups().catch(() => {});
    }
    if (!territories.length) {
      fetchTerritories().catch(() => {});
    }
  }, [customerGroups.length, territories.length, fetchCustomerGroups, fetchTerritories]);

  async function handleAddCustomerSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!newCustomerName.trim()) {
      setApiError(t('customer.name_required'));
      return;
    }
    if (isDelivery && !newCustomerPhone.trim()) {
      setApiError(t('customer.phone_required'));
      return;
    }

    setApiError('');
    setIsCreatingCustomer(true);

    try {
      const customerData: CreateCustomerData = {
        customer_name: newCustomerName.trim(),
        mobile_number: newCustomerPhone.trim() || undefined,
        address: newCustomerAddress.trim() || undefined,
      };

      const response = await addCustomer(customerData);
      const created = response.data;
      onCustomerCreated({
        id: created.name ?? created.customer_name,
        name: created.customer_name,
        phone: created.mobile_number || '',
        address: created.address || newCustomerAddress.trim() || '',
      });
      setNewCustomerName('');
      setNewCustomerPhone('');
      setNewCustomerAddress('');
      onSuccess?.();
      onClose();
    } catch (error: unknown) {
      setApiError(error instanceof Error ? error.message : t('customer.failed_create'));
    } finally {
      setIsCreatingCustomer(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleAddCustomerSubmit}>
      {apiError && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3">
          <div className="text-sm text-red-600">{apiError}</div>
        </div>
      )}
      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="new-customer-name">
          {t('customer.name_label')} <span className="text-red-500">*</span>
        </label>
        <Input
          id="new-customer-name"
          type="text"
          value={newCustomerName}
          onChange={(e) => setNewCustomerName(e.target.value)}
          required
          disabled={isCreatingCustomer}
          autoFocus
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="new-customer-phone">
          {t('customer.phone_label')}{' '}
          {isDelivery ? (
            <span className="text-red-500">*</span>
          ) : (
            <span className="text-xs font-normal text-gray-400">({t('customer.optional')})</span>
          )}
        </label>
        <div className="relative">
          <Input
            id="new-customer-phone"
            type="tel"
            value={newCustomerPhone}
            onChange={(e) => setNewCustomerPhone(e.target.value)}
            required={isDelivery}
            disabled={isCreatingCustomer}
            className="pl-10"
            placeholder="(71) 99999-9999"
          />
          <Phone className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" />
        </div>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="new-customer-address">
          {t('customer.address_label')}{' '}
          {!isDelivery && (
            <span className="text-xs font-normal text-gray-400">({t('customer.optional')})</span>
          )}
        </label>
        <div className="relative">
          <Input
            id="new-customer-address"
            type="text"
            value={newCustomerAddress}
            onChange={(e) => setNewCustomerAddress(e.target.value)}
            disabled={isCreatingCustomer}
            className="pl-10"
            placeholder={t('customer.address_placeholder')}
          />
          <MapPin className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" />
        </div>
      </div>
      <div className="flex gap-3 mt-6">
        <Button type="submit" variant="default" className="flex-1" disabled={isCreatingCustomer}>
          {isCreatingCustomer ? (
            <>
              <Loader className="mr-2 h-4 w-4 animate-spin" />
              {t('customer.adding')}
            </>
          ) : (
            t('customer.add_button')
          )}
        </Button>
        <Button type="button" variant="outline" onClick={onClose} disabled={isCreatingCustomer}>
          {t('common.cancel')}
        </Button>
      </div>
    </form>
  );
}

export function CustomerPicker({
  value,
  onChange,
  disabled,
  isWalkInAllowed = false,
  isDelivery = false,
}: CustomerPickerProps) {
  const [showNewCustomerForm, setShowNewCustomerForm] = useState(false);
  const [isCreatingCustomer, setIsCreatingCustomer] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [searchResults, setSearchResults] = useState<CustomerSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [prefillName, setPrefillName] = useState('');
  const [prefillPhone, setPrefillPhone] = useState('');

  useEffect(() => {
    if (!isOpen || !searchTerm.trim()) {
      setSearchResults([]);
      setSearchError(null);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    const handler = setTimeout(() => {
      searchCustomers(searchTerm)
        .then((results) => {
          setSearchResults(results);
          setIsSearching(false);
        })
        .catch(() => {
          setSearchError(t('customer.failed_search'));
          setIsSearching(false);
        });
    }, 250);
    return () => clearTimeout(handler);
  }, [searchTerm, isOpen]);

  const parseCustomer = (customer: CustomerSearchResult): Customer => ({
    id: customer.name,
    name:
      customer.customer_name ||
      customer.content?.match(/Customer Name : ([^|]+)/)?.[1]?.trim() ||
      customer.name,
    phone:
      customer.mobile_number ||
      customer.content?.match(/Mobile Number : ([^|]+)/)?.[1]?.trim() ||
      '',
    address: customer.address || '',
  });

  const openQuickCreate = () => {
    const trimmed = searchTerm.trim();
    if (/^\d+$/.test(trimmed)) {
      setPrefillPhone(trimmed);
      setPrefillName('');
    } else {
      setPrefillName(trimmed);
      setPrefillPhone('');
    }
    setShowNewCustomerForm(true);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setIsOpen(true);
      setHighlightedIndex(0);
      return;
    }
    if (e.key === 'ArrowDown') {
      setHighlightedIndex((prev) => Math.min(prev + 1, searchResults.length));
      e.preventDefault();
    } else if (e.key === 'ArrowUp') {
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
      e.preventDefault();
    } else if (e.key === 'Enter' && isOpen) {
      if (highlightedIndex === searchResults.length) {
        openQuickCreate();
      } else if (searchResults[highlightedIndex]) {
        onChange(parseCustomer(searchResults[highlightedIndex]));
        setSearchTerm('');
        setIsOpen(false);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const displayPhone =
    value?.phone && value.phone !== '0000000000' ? value.phone : '';

  return (
    <div className="relative">
      {value ? (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-blue-50 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-sm text-blue-900 truncate">{value.name}</p>
            {displayPhone && (
              <p className="text-xs text-blue-700 truncate">{displayPhone}</p>
            )}
          </div>
          <Button
            onClick={() => onChange(null)}
            disabled={disabled}
            variant="ghost"
            size="sm"
            className="text-blue-700 hover:text-blue-800 shrink-0 h-8 px-2"
          >
            {t('common.change')}
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <input
              type="text"
              value={searchTerm}
              disabled={disabled}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setIsOpen(true);
                setHighlightedIndex(0);
              }}
              onFocus={() => setIsOpen(true)}
              onBlur={() => setTimeout(() => setIsOpen(false), 120)}
              onKeyDown={handleKeyDown}
              placeholder={
                isWalkInAllowed
                  ? t('customer.walkin_placeholder')
                  : t('customer.search_placeholder')
              }
              className="h-9 w-full rounded-lg border border-gray-200 ps-3 pe-8 py-1.5 text-sm font-medium text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              autoComplete="off"
            />
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            {isOpen && (
              <div className="absolute z-50 mt-1.5 max-h-72 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg">
                {isSearching && (
                  <div className="flex items-center justify-center p-3 text-sm text-gray-500">
                    <Loader className="mr-2 h-4 w-4 animate-spin" /> {t('common.searching')}
                  </div>
                )}
                {searchError && (
                  <div className="p-3 text-center text-sm text-red-500">{searchError}</div>
                )}
                {searchResults.map((customer, idx) => {
                  const parsed = parseCustomer(customer);
                  const cleanPhone =
                    parsed.phone && parsed.phone !== '0000000000' ? parsed.phone : '';
                  return (
                    <button
                      key={customer.name}
                      type="button"
                      className={`w-full px-3 py-2 text-left text-sm ${
                        idx === highlightedIndex
                          ? 'bg-primary-50 text-primary-700'
                          : 'hover:bg-gray-50'
                      }`}
                      onMouseDown={() => {
                        onChange(parsed);
                        setSearchTerm('');
                        setIsOpen(false);
                      }}
                    >
                      <div className="font-medium truncate">{parsed.name}</div>
                      {(cleanPhone || parsed.address) && (
                        <div className="text-xs text-gray-500 truncate">
                          {[cleanPhone, parsed.address].filter(Boolean).join(' • ')}
                        </div>
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="flex w-full items-center gap-2 border-t border-gray-100 px-3 py-2 text-sm font-medium text-primary-600 hover:bg-gray-50"
                  onMouseDown={openQuickCreate}
                >
                  <UserPlus className="h-4 w-4" /> {t('customer.add_new')}
                </button>
              </div>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={disabled}
            onClick={openQuickCreate}
            title={t('customer.add_new')}
            aria-label={t('customer.add_new')}
            className="h-9 w-9 shrink-0 text-primary-600 border-gray-200 hover:bg-primary-50"
          >
            <UserPlus className="h-4 w-4" />
          </Button>
        </div>
      )}
      {showNewCustomerForm && (
        <Dialog open={showNewCustomerForm} onOpenChange={setShowNewCustomerForm}>
          <DialogContent className="max-h-[85vh] w-full max-w-md overflow-y-auto p-5">
            <h3 className="mb-4 text-lg font-semibold text-gray-900">
              {t('customer.add_customer_title')}
            </h3>
            <NewCustomerForm
              onClose={() => setShowNewCustomerForm(false)}
              onCustomerCreated={onChange}
              isCreatingCustomer={isCreatingCustomer}
              setIsCreatingCustomer={setIsCreatingCustomer}
              prefillName={prefillName}
              prefillPhone={prefillPhone}
              isDelivery={isDelivery}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
