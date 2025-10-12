import React, { useState } from 'react';
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  Box,
  Divider,
  Avatar,
  Menu,
  MenuItem,
  IconButton,
  Collapse,
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  Build,
  Settings,
  AccountCircle,
  ExitToApp,
  TrendingUp,
  ExpandLess,
  ExpandMore,
  CloudDone,
  Security,
  People,
  Notifications,
  Link as LinkIcon,
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';

const drawerWidth = 280;

export default function Sidebar() {
  const { user, logout } = useAuth();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [expandedSections, setExpandedSections] = useState<string[]>(['system']);
  const navigate = useNavigate();
  const location = useLocation();

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = async () => {
    handleMenuClose();
    await logout();
  };

  const handleSectionToggle = (section: string) => {
    setExpandedSections(prev => 
      prev.includes(section) 
        ? prev.filter(s => s !== section)
        : [...prev, section]
    );
  };

  const isActive = (path: string) => location.pathname === path;

  const menuItems = [
    { path: '/', label: 'Dashboard', icon: <DashboardIcon /> },
    { path: '/connections', label: 'Connections', icon: <LinkIcon /> },
  ];

  const systemMenuItems = [
    { path: '/services', label: 'Services', icon: <Build /> },
    { path: '/configurations', label: 'Configurations', icon: <Settings /> },
  ];

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: drawerWidth,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width: drawerWidth,
          boxSizing: 'border-box',
          bgcolor: 'grey.50',
          borderRight: '1px solid',
          borderColor: 'divider',
          top: 64, // Height of AppBar
          height: 'calc(100vh - 64px)',
        },
      }}
    >
      {/* Navigation Menu */}
      <List sx={{ flexGrow: 1, py: 2 }}>
        {/* Main Menu Items */}
        {menuItems.map((item) => (
          <ListItem key={item.path} disablePadding>
            <ListItemButton
              selected={isActive(item.path)}
              onClick={() => navigate(item.path)}
              sx={{
                mx: 1,
                mb: 1,
                borderRadius: 2,
                py: 1.5,
                '&.Mui-selected': {
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  '&:hover': {
                    bgcolor: 'primary.dark',
                  },
                  '& .MuiListItemIcon-root': {
                    color: 'primary.contrastText',
                  }
                },
                '&:hover': {
                  bgcolor: 'grey.100',
                }
              }}
            >
              <ListItemIcon sx={{ minWidth: 40 }}>
                {item.icon}
              </ListItemIcon>
              <ListItemText 
                primary={item.label}
                primaryTypographyProps={{
                  variant: 'body2',
                  fontWeight: isActive(item.path) ? 'bold' : 'normal'
                }}
              />
            </ListItemButton>
          </ListItem>
        ))}

        {/* System Dropdown */}
        <ListItem disablePadding>
          <ListItemButton
            onClick={() => handleSectionToggle('system')}
            sx={{
              mx: 1,
              mb: 1,
              borderRadius: 2,
              py: 1.5,
              bgcolor: systemMenuItems.some(item => isActive(item.path)) ? 'primary.light' : 'transparent',
              '&:hover': {
                bgcolor: 'grey.100',
              }
            }}
          >
            <ListItemIcon sx={{ minWidth: 40 }}>
              <CloudDone />
            </ListItemIcon>
            <ListItemText 
              primary="System"
              primaryTypographyProps={{
                variant: 'body2',
                fontWeight: systemMenuItems.some(item => isActive(item.path)) ? 'bold' : 'normal'
              }}
            />
            {expandedSections.includes('system') ? <ExpandLess /> : <ExpandMore />}
          </ListItemButton>
        </ListItem>

        {/* System Submenu */}
        <Collapse in={expandedSections.includes('system')} timeout="auto" unmountOnExit>
          <List component="div" disablePadding>
            {systemMenuItems.map((item) => (
              <ListItem key={item.path} disablePadding>
                <ListItemButton
                  selected={isActive(item.path)}
                  onClick={() => navigate(item.path)}
                  sx={{
                    pl: 6,
                    mx: 1,
                    mb: 1,
                    borderRadius: 2,
                    py: 1.5,
                    '&.Mui-selected': {
                      bgcolor: 'primary.main',
                      color: 'primary.contrastText',
                      '&:hover': {
                        bgcolor: 'primary.dark',
                      },
                      '& .MuiListItemIcon-root': {
                        color: 'primary.contrastText',
                      }
                    },
                    '&:hover': {
                      bgcolor: 'grey.100',
                    }
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 40 }}>
                    {item.icon}
                  </ListItemIcon>
                  <ListItemText 
                    primary={item.label}
                    primaryTypographyProps={{
                      variant: 'body2',
                      fontWeight: isActive(item.path) ? 'bold' : 'normal'
                    }}
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Collapse>
      </List>

      {/* Footer */}
      <Box sx={{ p: 2, bgcolor: 'grey.100', textAlign: 'center' }}>
        <Typography variant="caption" color="text.secondary">
          v1.0.0 • Development Mode
        </Typography>
      </Box>
    </Drawer>
  );
}
