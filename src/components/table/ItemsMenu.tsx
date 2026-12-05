import React, { ReactNode } from 'react';
import { styled, alpha } from '@mui/material/styles';
import IconButton from '@mui/material/IconButton';
import Menu, { MenuProps } from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import { Divider } from '@mui/material';
import { GridRowId } from '@mui/x-data-grid';

interface ItemsMenuProps {
  rowId: GridRowId;
  children?: (close: () => void) => ReactNode;
  label?: string;
  handleDelete: (id: GridRowId) => void;
  handleEdit: (id: GridRowId) => void;
  handleCopy?: (id: GridRowId) => void;
}

const StyledMenu = styled((props: MenuProps) => (
  <Menu
    elevation={0}
    anchorOrigin={{
      vertical: 'bottom',
      horizontal: 'right',
    }}
    transformOrigin={{
      vertical: 'top',
      horizontal: 'right',
    }}
    {...props}
  />
))(({ theme }) => ({
  '& .MuiPaper-root': {
    borderRadius: 6,
    marginTop: theme.spacing(1),
    minWidth: 180,
    color: 'rgb(55, 65, 81)',
    boxShadow:
      'rgb(255, 255, 255) 0px 0px 0px 0px, rgba(0, 0, 0, 0.05) 0px 0px 0px 1px, rgba(0, 0, 0, 0.1) 0px 10px 15px -3px, rgba(0, 0, 0, 0.05) 0px 4px 6px -2px',
    '& .MuiMenu-list': {
      padding: '4px 0',
    },
    '& .MuiMenuItem-root': {
      '& .MuiSvgIcon-root': {
        fontSize: 18,
        color: theme.palette.text.secondary,
        marginRight: theme.spacing(1.5),
      },
      '&:active': {
        backgroundColor: alpha(
          theme.palette.primary.main,
          theme.palette.action.selectedOpacity,
        ),
      },
    },
    ...theme.applyStyles('dark', {
      color: theme.palette.grey[300],
    }),
  },
}));

const ItemsMenu: React.FC<ItemsMenuProps> = ({ rowId, children, label = 'more', handleDelete, handleEdit, handleCopy }) => {
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const buttonId = React.useId();
  const menuId = `${buttonId}-menu`;
  const open = Boolean(anchorEl);
  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const onEditClick = () => {
    handleEdit(rowId)
    handleClose()
  }
  const onDeleteClick = () => {
    handleDelete(rowId)
    handleClose()
  }

  const handleClose = () => {
    setAnchorEl(null);
  };

  return (
    <div>
      <IconButton
        aria-label={label}
        id={buttonId}
        aria-controls={open ? menuId : undefined}
        aria-expanded={open ? 'true' : undefined}
        aria-haspopup="menu"
        onClick={handleClick}
      >
        <MoreVertIcon />
      </IconButton>
      <StyledMenu
        id={menuId}
        MenuListProps={{
          'aria-labelledby': buttonId,
        }}
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
      >
        {children?.(handleClose)}
        { children ? (<Divider sx={{ my: 0.5 }} />) : null}
        <MenuItem onClick={onEditClick} disableRipple>
          <EditIcon />
          Editar
        </MenuItem>
        {handleCopy && (
          <MenuItem onClick={() => { handleClose(); handleCopy(rowId); }} disableRipple>
            <ContentCopyOutlined />
            Copiar treino
          </MenuItem>
        )}
        <MenuItem onClick={onDeleteClick} disableRipple>
          <DeleteIcon />
          Excluir
        </MenuItem>
      </StyledMenu>
    </div>
  );
}

export default ItemsMenu;
