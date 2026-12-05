import React, { useState, useEffect, useCallback } from 'react';
import { useBranchContext } from '../../context/BranchContext';
import {
  Users,
  Plus,
  ShieldCheck,
  Edit2,
  ChefHat,
  CreditCard,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  KeyRound,
} from 'lucide-react';
import { Button, Input, Spinner, StateMessage, showToast } from '@ury/ui';
import { Switch } from '../../components/ui/switch';
import { call, parseFrappeError } from '@ury/core';
import SideDrawer from '../../components/layout/SideDrawer';

type ProfileKey = 'owner_manager' | 'cashier' | 'kitchen';

interface TeamProfileOption {
  key: ProfileKey;
  label: string;
  description: string;
  roles: string[];
  pos_billing: boolean;
}

interface TeamMember {
  name: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  enabled: boolean;
  profile_key: ProfileKey;
  profile_label: string;
  is_system_admin: boolean;
  ready_for_pos: boolean;
}

interface TeamResponse {
  profiles: TeamProfileOption[];
  members: TeamMember[];
  branch: string | null;
}

interface MemberFormState {
  first_name: string;
  last_name: string;
  email: string;
  profile_key: ProfileKey;
  password: string;
  enabled: boolean;
}

const DEFAULT_PROFILES: TeamProfileOption[] = [
  {
    key: 'owner_manager',
    label: 'Dono / Gerente',
    description:
      'Acesso completo ao Painel Gerencial, Relatórios, Frente de Caixa e Cozinha.',
    roles: ['URY Manager', 'URY Cashier', 'URY Captain'],
    pos_billing: true,
  },
  {
    key: 'cashier',
    label: 'Caixa / Atendente',
    description:
      'Abre e fecha turno, lança vendas, gerencia entregas e recebe pagamentos no PDV.',
    roles: ['URY Cashier', 'URY Captain'],
    pos_billing: true,
  },
  {
    key: 'kitchen',
    label: 'Cozinha',
    description:
      'Acessa diretamente a fila ao vivo da Cozinha (KDS) para preparar e despachar pedidos.',
    roles: ['URY Captain'],
    pos_billing: false,
  },
];

function getProfileBadgeStyle(profileKey: ProfileKey): {
  className: string;
  Icon: React.ElementType;
} {
  switch (profileKey) {
    case 'owner_manager':
      return {
        className: 'bg-primary-50 text-primary-900 border-primary-200',
        Icon: ShieldCheck,
      };
    case 'kitchen':
      return {
        className: 'bg-amber-50 text-amber-800 border-amber-200',
        Icon: ChefHat,
      };
    case 'cashier':
    default:
      return {
        className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        Icon: CreditCard,
      };
  }
}

export const UserPage: React.FC = () => {
  const { activeBranchId } = useBranchContext();

  const [profiles, setProfiles] = useState<TeamProfileOption[]>(DEFAULT_PROFILES);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const [form, setForm] = useState<MemberFormState>({
    first_name: '',
    last_name: '',
    email: '',
    profile_key: 'cashier',
    password: '',
    enabled: true,
  });

  const loadTeam = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await call<any>('ury.ury.api.store_settings.get_team_members', {
        branch: activeBranchId !== 'all' ? activeBranchId : undefined,
      });
      const payload: TeamResponse = res?.message ?? res;
      if (Array.isArray(payload.profiles) && payload.profiles.length > 0) {
        setProfiles(payload.profiles);
      }
      setMembers(Array.isArray(payload.members) ? payload.members : []);
    } catch (err) {
      setLoadError(
        parseFrappeError(err, 'Não foi possível carregar os membros da equipe.')
      );
    } finally {
      setLoading(false);
    }
  }, [activeBranchId]);

  useEffect(() => {
    loadTeam();
  }, [loadTeam]);

  const openCreateDrawer = () => {
    setEditingMember(null);
    setShowPassword(false);
    setForm({
      first_name: '',
      last_name: '',
      email: '',
      profile_key: 'cashier',
      password: '',
      enabled: true,
    });
    setIsDrawerOpen(true);
  };

  const openEditDrawer = (member: TeamMember) => {
    setEditingMember(member);
    setShowPassword(false);
    setForm({
      first_name: member.first_name || member.full_name || member.name,
      last_name: member.last_name || '',
      email: member.email || member.name,
      profile_key: member.profile_key || 'cashier',
      password: '',
      enabled: member.enabled,
    });
    setIsDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.first_name.trim()) {
      showToast.error('Informe o nome do colaborador.');
      return;
    }

    if (!editingMember && !form.email.trim()) {
      showToast.error('Informe o e-mail de login.');
      return;
    }

    if (!editingMember && form.password.length < 4) {
      showToast.error('Defina uma senha inicial com pelo menos 4 caracteres.');
      return;
    }

    if (editingMember && form.password && form.password.length < 4) {
      showToast.error('A nova senha deve ter pelo menos 4 caracteres.');
      return;
    }

    setSaving(true);
    try {
      const res = await call<any>('ury.ury.api.store_settings.save_team_member', {
        email: editingMember ? editingMember.name : form.email.trim(),
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        profile_key: form.profile_key,
        password: form.password,
        enabled: form.enabled ? 1 : 0,
        is_edit: editingMember ? 1 : 0,
        branch: activeBranchId !== 'all' ? activeBranchId : undefined,
      });
      const payload: TeamResponse = res?.message ?? res;
      if (Array.isArray(payload.members)) {
        setMembers(payload.members);
      } else {
        await loadTeam();
      }
      setIsDrawerOpen(false);
      showToast.success(
        editingMember
          ? 'Dados de acesso atualizados e sincronizados com o PDV'
          : 'Colaborador criado e liberado automaticamente para uso imediato'
      );
    } catch (err) {
      showToast.error(
        parseFrappeError(err, 'Não foi possível salvar os dados do colaborador.')
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div
        role="status"
        aria-busy="true"
        className="py-20 flex items-center justify-center rounded-xl border border-slate-200 bg-white"
      >
        <Spinner message="Carregando equipe..." />
      </div>
    );
  }

  if (loadError) {
    return (
      <StateMessage
        variant="error"
        title="Falha ao carregar a equipe"
        description={loadError}
        actionLabel="Tentar novamente"
        onAction={loadTeam}
        className="rounded-xl border border-slate-200 bg-white"
      />
    );
  }

  return (
    <div className="max-w-5xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Equipe e Acessos</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Cadastre operadores com senha definida na hora — o vínculo com a loja e o PDV é automático.
            </p>
          </div>
        </div>

        <Button
          type="button"
          onClick={openCreateDrawer}
          className="bg-primary hover:bg-primary/90 text-white font-semibold shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
          <span>Novo Colaborador</span>
        </Button>
      </div>

      {/* Team List */}
      {members.length === 0 ? (
        <StateMessage
          variant="empty"
          title="Nenhum colaborador cadastrado"
          description="Adicione contas para o caixa, cozinha ou gerência com senha pronta para uso."
          actionLabel="Novo Colaborador"
          onAction={openCreateDrawer}
          className="rounded-xl border border-slate-200 bg-white"
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="space-y-3 p-3 sm:hidden">
            {members.map((member) => {
              const { className: roleClass, Icon: RoleIcon } =
                getProfileBadgeStyle(member.profile_key);

              return (
                <article
                  key={member.name}
                  className="space-y-3 rounded-lg border border-slate-200 p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold uppercase text-primary">
                      {(member.full_name || member.email || '?').charAt(0)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-semibold text-slate-900">
                        {member.full_name}
                      </h2>
                      {member.is_system_admin && (
                        <p className="text-xs text-slate-600">Conta principal do sistema</p>
                      )}
                    </div>
                  </div>
                  <p className="break-all text-sm text-slate-700">
                    {member.is_system_admin ? 'Administrator' : member.email}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${roleClass}`}
                    >
                      <RoleIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{member.profile_label}</span>
                    </span>
                    <span className={`text-xs font-medium ${
                      member.enabled ? 'text-emerald-800' : 'text-slate-700'
                    }`}>
                      {member.enabled
                        ? member.ready_for_pos
                          ? 'Ativo e liberado'
                          : 'Ativo (pendente de vínculo)'
                        : 'Desativado'}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openEditDrawer(member)}
                    className="min-h-11 w-full text-slate-700"
                  >
                    <Edit2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    Editar colaborador
                  </Button>
                </article>
              );
            })}
          </div>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left text-sm text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Colaborador
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Login (E-mail)
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Cargo
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member) => {
                  const { className: roleClass, Icon: RoleIcon } =
                    getProfileBadgeStyle(member.profile_key);

                  return (
                    <tr
                      key={member.name}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-primary/15 text-primary font-bold text-xs uppercase flex items-center justify-center shrink-0">
                            {(member.full_name || member.email || '?').charAt(0)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">
                              {member.full_name}
                            </div>
                            {member.is_system_admin && (
                              <span className="text-xs text-slate-600">
                                Conta principal do sistema
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 font-medium text-slate-700">
                        {member.is_system_admin ? (
                          <span className="font-mono text-xs text-slate-800">
                            Administrator
                          </span>
                        ) : (
                          member.email
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${roleClass}`}
                        >
                          <RoleIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{member.profile_label}</span>
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        {member.enabled ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800">
                            <CheckCircle2
                              className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              {member.ready_for_pos
                                ? 'Ativo e liberado'
                                : 'Ativo (clique em editar p/ vincular)'}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                            <XCircle
                              className="w-3.5 h-3.5 text-slate-500 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Desativado</span>
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDrawer(member)}
                          className="text-slate-700 border-slate-200 hover:bg-slate-50"
                        >
                          <Edit2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                          <span>Editar</span>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Drawer */}
      <SideDrawer
        isOpen={isDrawerOpen}
        onClose={() => !saving && setIsDrawerOpen(false)}
        title={editingMember ? 'Editar Colaborador' : 'Novo Colaborador'}
      >
        <form onSubmit={handleSave} className="space-y-5 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="member-first-name"
                className="block font-medium text-slate-800"
              >
                Nome <span className="text-red-600">*</span>
              </label>
              <Input
                id="member-first-name"
                required
                value={form.first_name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, first_name: e.target.value }))
                }
                placeholder="Ex: Lucas"
                className="rounded-lg"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="member-last-name"
                className="block font-medium text-slate-800"
              >
                Sobrenome{' '}
                <span className="text-xs font-normal text-slate-600">(opcional)</span>
              </label>
              <Input
                id="member-last-name"
                value={form.last_name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, last_name: e.target.value }))
                }
                placeholder="Ex: Silva"
                className="rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="member-email"
              className="block font-medium text-slate-800"
            >
              E-mail de Login <span className="text-red-600">*</span>
            </label>
            <Input
              id="member-email"
              type={editingMember?.is_system_admin ? 'text' : 'email'}
              required
              disabled={!!editingMember}
              value={editingMember?.is_system_admin ? 'Administrator' : form.email}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, email: e.target.value }))
              }
              placeholder="Ex: caixa@periclesburger.com"
              className="rounded-lg"
            />
          </div>

          {/* 3 Real Profiles Selection */}
          <fieldset className="space-y-2">
            <legend className="font-medium text-slate-800">
              Cargo na Hamburgueria <span className="text-red-600">*</span>
            </legend>

            <div className="space-y-2">
              {profiles.map((prof) => {
                const selected = form.profile_key === prof.key;
                const { Icon } = getProfileBadgeStyle(prof.key);
                const disabledRole = !!editingMember?.is_system_admin;

                return (
                  <label
                    key={prof.key}
                    htmlFor={`role-${prof.key}`}
                    className={`flex items-start gap-3 rounded-lg border p-3.5 transition-colors ${
                      disabledRole
                        ? 'opacity-60 cursor-not-allowed bg-slate-50 border-slate-200'
                        : selected
                          ? 'border-primary bg-primary/5 cursor-pointer'
                          : 'border-slate-200 bg-white hover:bg-slate-50 cursor-pointer'
                    }`}
                  >
                    <input
                      id={`role-${prof.key}`}
                      type="radio"
                      name="member-profile"
                      value={prof.key}
                      checked={selected}
                      disabled={disabledRole}
                      onChange={() =>
                        setForm((prev) => ({ ...prev, profile_key: prof.key }))
                      }
                      className="mt-1 h-4 w-4 accent-primary shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                        <Icon className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                        <span>{prof.label}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {prof.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* Direct Password Setup / Reset */}
          <div className="space-y-1.5">
            <label
              htmlFor="member-password"
              className="flex items-center gap-1.5 font-medium text-slate-800"
            >
              <KeyRound className="w-4 h-4 text-slate-600" aria-hidden="true" />
              <span>
                {editingMember ? 'Redefinir Senha' : 'Definir Senha de Acesso'}
              </span>
              {!editingMember ? (
                <span className="text-red-600">*</span>
              ) : (
                <span className="text-xs font-normal text-slate-600">
                  (opcional)
                </span>
              )}
            </label>

            <div className="relative">
              <Input
                id="member-password"
                type={showPassword ? 'text' : 'password'}
                required={!editingMember}
                minLength={4}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, password: e.target.value }))
                }
                placeholder={
                  editingMember
                    ? 'Deixe em branco para manter a senha atual'
                    : 'Mínimo de 4 caracteres'
                }
                className="rounded-lg pr-10"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-600 hover:text-slate-900"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
            <p className="text-xs text-slate-600">
              {editingMember
                ? 'Preencha apenas se quiser trocar a senha deste colaborador na hora.'
                : 'O colaborador já pode entrar imediatamente com seu e-mail e esta senha.'}
            </p>
          </div>

          {/* Active toggle (when editing non-system-admin) */}
          {editingMember && !editingMember.is_system_admin && (
            <div className="pt-2 flex items-center justify-between gap-4 border-t border-slate-100">
              <div>
                <label
                  htmlFor="member-enabled"
                  className="font-medium text-slate-900 cursor-pointer"
                >
                  Acesso Ativo
                </label>
                <p className="text-xs text-slate-600">
                  Desative para bloquear o login sem apagar o histórico de vendas.
                </p>
              </div>
              <Switch
                id="member-enabled"
                checked={form.enabled}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({ ...prev, enabled: checked }))
                }
              />
            </div>
          )}

          <div className="pt-5 flex justify-end gap-2.5 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDrawerOpen(false)}
              disabled={saving}
              className="border-slate-200 text-slate-700"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-primary hover:bg-primary/90 text-white font-semibold px-5"
            >
              {saving
                ? 'Salvando...'
                : editingMember
                  ? 'Salvar Alterações'
                  : 'Criar e Liberar Acesso'}
            </Button>
          </div>
        </form>
      </SideDrawer>
    </div>
  );
};

export default UserPage;
