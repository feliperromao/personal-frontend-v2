import type { ReactNode } from 'react';
import { AddToHomeScreenOutlined, Close, LogoutOutlined, PersonOutline } from '@mui/icons-material';
import { Box, Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { NavLink } from 'react-router-dom';
import BrandMark from '../BrandMark';

interface MobileNavigationProps {
  open: boolean;
  items: { path: string; label: string; mobileLabel?: string; icon: ReactNode }[];
  profileLabel: string;
  onClose: () => void;
  onInstall?: () => void;
  onLogout: () => void;
}

export default function MobileNavigation({ open, items, profileLabel, onClose, onInstall, onLogout }: MobileNavigationProps) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          id: 'mobile-navigation',
          role: 'dialog',
          'aria-modal': true,
          'aria-label': 'Menu de navegação',
          sx: {
            width: 'min(360px, calc(100% - 48px))',
            borderRadius: '0 16px 16px 0',
            pt: 'calc(env(safe-area-inset-top, 0px) + 8px)',
            pb: 'calc(var(--app-safe-bottom) + 8px)',
            pl: 'max(12px, env(safe-area-inset-left, 0px))',
            pr: 1.5,
            overscrollBehavior: 'contain',
          },
        },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, pl: 1, pb: 1.5 }}>
        <BrandMark />
        <IconButton aria-label="Fechar menu" onClick={onClose} sx={{ color: 'text.primary' }}>
          <Close />
        </IconButton>
      </Box>
      <List
        component="nav"
        aria-label="Navegação principal"
        disablePadding
        sx={(theme) => ({
          '& .MuiListItemButton-root': { minHeight: 52, borderRadius: 99, gap: 2, color: 'text.secondary' },
          '& .MuiListItemIcon-root': { minWidth: 0, color: 'inherit' },
          '& .MuiListItemButton-root[aria-current="page"]': {
            bgcolor: alpha(theme.palette.primary.main, 0.10),
            color: 'primary.dark',
            '& .MuiTypography-root': { fontWeight: 700 },
          },
        })}
      >
        {items.map((item) => (
          <ListItemButton key={item.path} component={NavLink} end={item.path === '/'} to={item.path} onClick={onClose}>
            <ListItemIcon>{item.icon}</ListItemIcon>
            <ListItemText primary={item.mobileLabel ?? item.label} />
          </ListItemButton>
        ))}
        <Divider sx={{ my: 1 }} />
        <ListItemButton component={NavLink} to="/profile" onClick={onClose}>
          <ListItemIcon><PersonOutline /></ListItemIcon>
          <ListItemText primary={profileLabel} />
        </ListItemButton>
        {onInstall && (
          <ListItemButton component="button" onClick={onInstall} sx={{ width: '100%' }}>
            <ListItemIcon><AddToHomeScreenOutlined /></ListItemIcon>
            <ListItemText primary="Instalar aplicativo" />
          </ListItemButton>
        )}
        <ListItemButton component="button" onClick={onLogout} sx={{ width: '100%' }}>
          <ListItemIcon><LogoutOutlined /></ListItemIcon>
          <ListItemText primary="Sair" />
        </ListItemButton>
      </List>
    </Drawer>
  );
}
