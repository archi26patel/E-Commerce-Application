import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/shared/status-badge';

describe('Design System Components', () => {
  it('renders Button with accessible label and loading state', () => {
    render(<Button isLoading>Checkout</Button>);
    const btn = screen.getByRole('button', { name: /checkout/i });
    expect(btn).toBeDisabled();
  });

  it('renders StatusBadge formatting underscores nicely', () => {
    render(<StatusBadge status="OUT_FOR_DELIVERY" />);
    expect(screen.getByText('OUT FOR DELIVERY')).toBeInTheDocument();
  });
});
