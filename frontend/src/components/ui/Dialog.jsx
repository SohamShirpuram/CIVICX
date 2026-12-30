import React from 'react';
import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import Button from './Button.jsx';

export default function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="ui-dialog-overlay" />
        <RadixDialog.Content className="ui-dialog-content">
          <div className="ui-dialog-header">
            <div>
              <RadixDialog.Title className="ui-dialog-title">{title}</RadixDialog.Title>
              {description && (
                <RadixDialog.Description className="ui-dialog-description">
                  {description}
                </RadixDialog.Description>
              )}
            </div>
            <RadixDialog.Close asChild>
              <Button
                variant="ghost"
                size="sm"
                className="ui-dialog-close"
                aria-label="Close dialog"
              >
                <X size={18} aria-hidden="true" />
              </Button>
            </RadixDialog.Close>
          </div>
          {children}
          {footer && <div className="ui-dialog-footer">{footer}</div>}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
