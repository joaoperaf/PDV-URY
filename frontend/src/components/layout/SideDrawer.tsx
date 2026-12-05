import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '@ury/ui';

interface SideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export const SideDrawer: React.FC<SideDrawerProps> = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;

  return createPortal(
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      className="z-[100] p-4"
    >
      <DialogContent
        showCloseButton={false}
        className="flex h-fit max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-lg bg-white p-0 shadow-2xl"
      >
        <DialogHeader className="flex-row items-center justify-between space-y-0 border-b border-gray-100 bg-gray-50/50 p-6 text-left">
          <DialogTitle className="text-xl font-bold text-gray-900">{title}</DialogTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            aria-label="Fechar"
            className="h-10 w-10 rounded-full border-none bg-transparent p-2 text-gray-700 hover:bg-gray-100 hover:text-gray-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </Button>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </DialogContent>
    </Dialog>,
    document.body
  );
};

export default SideDrawer;
