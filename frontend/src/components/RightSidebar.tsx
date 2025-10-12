import React from 'react';
import {
  Drawer,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Typography,
  Box,
  Divider,
  Card,
  CardContent,
} from '@mui/material';
import {
  Analytics,
  People,
  Security,
  CloudDone,
  Settings,
  Link as LinkIcon,
} from '@mui/icons-material';
import { useActivity } from '../contexts/ActivityContext';

const rightDrawerWidth = 320;

export default function RightSidebar() {
  const { activities } = useActivity();

  const getIcon = (type: string) => {
    switch (type) {
      case 'connection': return <LinkIcon />;
      case 'auth': return <Security />;
      case 'user': return <People />;
      case 'service': return <CloudDone />;
      case 'system': return <Settings />;
      default: return <Analytics />;
    }
  };

  return (
    <Drawer
      variant="permanent"
      anchor="right"
      sx={{
        width: rightDrawerWidth,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width: rightDrawerWidth,
          boxSizing: 'border-box',
          bgcolor: 'white',
          borderLeft: '1px solid',
          borderColor: 'divider',
          top: 64, // Height of AppBar
          height: 'calc(100vh - 64px)',
        },
      }}
    >
      {/* Header */}
      <Box sx={{ p: 3, bgcolor: 'grey.50' }}>
        <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center' }}>
          <Analytics sx={{ mr: 1 }} />
          Activity Feed
        </Typography>
      </Box>

      <Divider />

      {/* Recent Activity */}
      <Box sx={{ p: 2 }}>
        <Card elevation={0} sx={{ bgcolor: 'transparent' }}>
          <CardContent sx={{ p: 0 }}>
            <List sx={{ py: 0 }}>
              {activities.length === 0 ? (
                <Box sx={{ p: 3, textAlign: 'center' }}>
                  <Typography variant="body2" color="text.secondary">
                    No recent activity
                  </Typography>
                </Box>
              ) : (
                activities.map((activity) => (
                  <ListItem 
                    key={activity.id}
                    sx={{ 
                      px: 2,
                      py: 1.5,
                      mb: 1,
                      borderRadius: 2,
                      '&:hover': { 
                        bgcolor: 'grey.50' 
                      }
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <Box
                        sx={{
                          p: 1,
                          borderRadius: '50%',
                          bgcolor: 'primary.light',
                          color: 'primary.main',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: 32,
                          height: 32,
                        }}
                      >
                        {getIcon(activity.type)}
                      </Box>
                    </ListItemIcon>
                    <ListItemText
                      primary={
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>
                          {activity.action}
                        </Typography>
                      }
                      secondary={
                        <Typography variant="caption" color="text.secondary">
                          {activity.time}
                        </Typography>
                      }
                    />
                  </ListItem>
                ))
              )}
            </List>
          </CardContent>
        </Card>
      </Box>

      <Divider />

      {/* System Status Summary */}
      <Box sx={{ p: 2 }}>
        <Typography variant="subtitle2" sx={{ mb: 2, color: 'text.secondary' }}>
          System Status
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="body2">Services</Typography>
            <Typography variant="body2" color="success.main" sx={{ fontWeight: 'bold' }}>
              4/4 Online
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="body2">Health</Typography>
            <Typography variant="body2" color="success.main" sx={{ fontWeight: 'bold' }}>
              98%
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="body2">Uptime</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 'bold' }}>
              2h 15m
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Footer */}
      <Box sx={{ mt: 'auto', p: 2, bgcolor: 'grey.50', textAlign: 'center' }}>
        <Typography variant="caption" color="text.secondary">
          Last updated: {new Date().toLocaleTimeString()}
        </Typography>
      </Box>
    </Drawer>
  );
}
