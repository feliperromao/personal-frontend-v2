import { Search } from '@mui/icons-material';
import { InputAdornment, MenuItem, Stack, TextField } from '@mui/material';
import type { ReactNode } from 'react';
import { exerciseCategories } from '../../domain/types';

interface Props {
  search: string;
  group: string;
  onSearch: (value: string) => void;
  onGroup: (value: string) => void;
  children?: ReactNode;
}

export default function ExerciseFilters({ search, group, onSearch, onGroup, children }: Props) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
      <TextField
        label="Buscar exercício"
        size="small"
        value={search}
        onChange={(event) => onSearch(event.target.value)}
        InputProps={{ startAdornment: <InputAdornment position="start"><Search /></InputAdornment> }}
        sx={{ width: { xs: '100%', sm: 320 }, '& .MuiInputBase-root': { minHeight: 44, bgcolor: 'background.paper' } }}
      />
      <TextField
        select
        label="Grupo muscular"
        size="small"
        value={group}
        onChange={(event) => onGroup(event.target.value)}
        InputLabelProps={{ shrink: true }}
        SelectProps={{ displayEmpty: true }}
        sx={{ width: { xs: '100%', sm: 192 }, '& .MuiInputBase-root': { minHeight: 44, bgcolor: 'background.paper' } }}
      >
        <MenuItem value="">Todos os grupos</MenuItem>
        {exerciseCategories.map((category) => <MenuItem key={category.name} value={category.name}>{category.type}</MenuItem>)}
      </TextField>
      {children}
    </Stack>
  );
}
