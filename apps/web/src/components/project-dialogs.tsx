import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileUp } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { api } from '../api/client';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { Input } from './ui/input';

export function CreateProjectDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState('');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => api.createProject(name),
    onSuccess: async (project) => {
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      onOpenChange(false);
      setName('');
      await navigate(`/projects/${project.id}`);
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Begin with a name</DialogTitle>
          <DialogDescription>
            Structure can arrive later. This creates a private local project and a snapshot-ready
            database.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate();
          }}
        >
          <label className="block space-y-2">
            <span className="text-sm font-medium">Project name</span>
            <Input
              autoFocus
              value={name}
              maxLength={120}
              onChange={(event) => setName(event.target.value)}
              placeholder="The working title"
            />
          </label>
          <Button className="w-full" size="lg" disabled={!name.trim() || mutation.isPending}>
            {mutation.isPending ? 'Creating project' : 'Create project'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ImportProjectButton({
  variant = 'secondary',
}: {
  variant?: 'secondary' | 'default';
}) {
  const input = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: api.importProject,
    onSuccess: () => {
      toast.success('Import started. The project will appear after validation.');
      window.setTimeout(
        () => void queryClient.invalidateQueries({ queryKey: ['projects'] }),
        1_000,
      );
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".storyworld,application/zip"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) mutation.mutate(file);
          event.target.value = '';
        }}
      />
      <Button
        variant={variant}
        size="lg"
        onClick={() => input.current?.click()}
        disabled={mutation.isPending}
      >
        <FileUp className="size-4" />
        {mutation.isPending ? 'Uploading' : 'Import archive'}
      </Button>
    </>
  );
}
