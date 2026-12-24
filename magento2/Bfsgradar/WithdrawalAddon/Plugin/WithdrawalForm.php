<?php
// SPDX-License-Identifier: MIT
declare(strict_types=1);

namespace Bfsgradar\WithdrawalAddon\Plugin;

use Magento\Customer\Model\Session as CustomerSession;
use Magento\Framework\Escaper;
use Magento\Framework\Session\Generic;
use Zwernemann\Withdrawal\Block\Withdrawal\View;

/**
 * Ergänzt das Widerrufsformular des Moduls Zwernemann_Withdrawal, ohne dessen Dateien zu ändern.
 */
class WithdrawalForm
{
    public function __construct(
        private readonly CustomerSession $customerSession,
        private readonly Generic $session,
        private readonly Escaper $escaper
    ) {
    }

    /**
     * Angemeldete Kunden dürfen eine Gastbestellung widerrufen, die sie über Bestellnummer und E-Mail-Adresse
     * gefunden haben. Eigene Kontobestellungen laufen weiter über das Kundenkonto.
     * Siehe https://github.com/Zwernemann/magento2-withdrawl/issues/78
     */
    public function afterIsGuest(View $subject, bool $result): bool
    {
        if ($result || !$this->session->getGuestWithdrawalEmail()) {
            return $result;
        }
        $order = $subject->getOrder();

        return $order !== null
            && (int) $order->getCustomerId() !== (int) $this->customerSession->getCustomerId();
    }

    /**
     * Kästchen und Mengenfelder beim Teilwiderruf bekommen den Artikelnamen als Beschriftung (WCAG 1.3.1, 4.1.2).
     * Siehe https://github.com/Zwernemann/magento2-withdrawl/issues/77
     */
    public function afterToHtml(View $subject, string $result): string
    {
        $order = $subject->getOrder();
        if ($order === null || !str_contains($result, 'item_qty[')) {
            return $result;
        }
        $names = [];
        foreach ($order->getAllVisibleItems() as $item) {
            $names[(int) $item->getItemId()] = (string) $item->getName();
        }

        return preg_replace_callback('/<input\b[^>]*>/', function (array $match) use ($names): string {
            $tag = $match[0];
            if (str_contains($tag, 'aria-label') || str_contains($tag, 'type="hidden"')) {
                return $tag;
            }
            if (preg_match('/name="item_qty\[(\d+)\]"/', $tag, $id)) {
                $label = isset($names[(int) $id[1]]) ? $names[(int) $id[1]] . ', ' . __('Qty') : '';
            } elseif (str_contains($tag, 'name="selected_items[]"') && preg_match('/value="(\d+)"/', $tag, $id)) {
                $label = $names[(int) $id[1]] ?? '';
            } else {
                return $tag;
            }

            return $label === ''
                ? $tag
                : '<input aria-label="' . $this->escaper->escapeHtmlAttr($label) . '"' . substr($tag, 6);
        }, $result) ?? $result;
    }
}
