import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useUser } from '../context/UserContext';
import { useLicense } from '../context/LicenseContext';
import Card from '../components/UI/Card';
import Button from '../components/UI/Button';
import Input from '../components/UI/Input';
import { Users as UsersIcon, Plus, Search, Edit, Trash2, Shield, ShieldAlert, Clock, Upload, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { compressImage } from '../utils/imageUtils';

const Users = () => {
    const { t } = useTranslation();
    const { users, currentUser, createUser, updateUser, deleteUser, syncUsers, saveUserProfile } = useUser();
    const { isTeamPlan, currentPlan, getMaxUsers } = useLicense();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [editingUser, setEditingUser] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        role: 'user',
        avatar: null
    });

    // Access Control
    const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'owner';

    // PLAN-BASED RESTRICTION: Check if user can add team members
    const maxUsers = getMaxUsers();
    const canAddTeamMembers = isTeamPlan() || users.length < maxUsers;

    // Filter users based on role and search term
    const filteredUsers = users.filter(user => {
        // Non-admins can only see themselves
        if (!isAdmin && user.id !== currentUser?.id) return false;

        const name = user.name ? String(user.name).toLowerCase() : '';
        const email = user.email ? String(user.email).toLowerCase() : '';
        const term = searchTerm.toLowerCase();

        return name.includes(term) || email.includes(term);
    });

    const handleSubmit = (e) => {
        e.preventDefault();

        // Password Validation (Client Side)
        if (!editingUser && (!formData.password || formData.password.length < 6)) {
            alert("La contraseña debe tener al menos 6 caracteres.");
            return;
        }

        if (editingUser) {
            updateUser(editingUser.id, formData);
        } else if (isAdmin) {
            createUser(formData);
        }
        closeModal();
    };

    const openModal = (user = null) => {
        if (user) {
            setEditingUser(user);
            setFormData({
                name: user.name,
                email: user.email,
                password: user.password,
                role: user.role,
                avatar: user.avatar || null
            });
        } else if (isAdmin) {
            setEditingUser(null);
            setFormData({
                name: '',
                email: '',
                password: '',
                role: 'user',
                avatar: null
            });
        }
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingUser(null);
        setFormData({ name: '', email: '', password: '', role: 'user', avatar: null });
    };

    const formatDate = (isoString) => {
        if (!isoString) return 'Nunca';
        return new Date(isoString).toLocaleString();
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div className="flex items-center gap-3 text-brand-gold">
                    <UsersIcon size={32} />
                    <div>
                        <h2 className="text-2xl font-bold text-brand-light">{isAdmin ? t('users.title') : t('sidebar.myProfile')}</h2>
                        <p className="text-brand-light/60 text-sm">{isAdmin ? t('users.subtitle') : t('users.subtitle')}</p>
                    </div>
                </div>
                <div className="flex gap-3 items-center">
                    {isAdmin && (
                        canAddTeamMembers ? (
                            <Button onClick={() => openModal()} className="bg-brand-gold hover:bg-brand-gold/80 text-brand-deep font-bold">
                                <Plus size={20} /> {t('users.newUser')}
                            </Button>
                        ) : (
                            <div className="flex items-center gap-2 bg-brand-soft/50 px-4 py-2 rounded-lg border border-brand-gold/30">
                                <Shield size={18} className="text-brand-gold" />
                                <span className="text-brand-light/80 text-sm">
                                    Plan PRO: Solo 1 usuario
                                </span>
                                <a
                                    href="https://www.smartflow-suite.com/#pricing"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="ml-2 text-brand-gold hover:underline text-sm font-bold"
                                >
                                    Upgrade a Team →
                                </a>
                            </div>
                        )
                    )}


                </div>
            </div>

            <div className="flex items-center gap-4 bg-brand-soft p-4 rounded-xl shadow-sm border border-white/10">
                <Search className="text-brand-light/50" size={20} />
                <input
                    type="text"
                    placeholder={isAdmin ? t('users.searchPlaceholder') : t('common.search')}
                    className="bg-transparent border-none focus:ring-0 w-full text-brand-light placeholder-brand-light/30 outline-none"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <AnimatePresence>
                    {filteredUsers.map(user => (
                        <motion.div
                            key={user.id}
                            layout
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                        >
                            <Card className="hover:shadow-md transition-shadow h-full flex flex-col justify-between hover:border-brand-gold/30">
                                <div>
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="relative group">
                                            <div className="relative w-12 h-12 rounded-full overflow-hidden">
                                                {user.avatar ? (
                                                    <img src={user.avatar} alt={user.name} className="w-full h-full object-cover border border-brand-gold/30" />
                                                ) : (
                                                    <div className={`w-full h-full flex items-center justify-center text-lg font-bold ${user.role === 'admin' || user.role === 'owner' ? 'bg-brand-gold/20 text-brand-gold' : 'bg-brand-light/10 text-brand-light'}`}>
                                                        {user.name ? user.name.charAt(0) : '?'}
                                                    </div>
                                                )}

                                                {/* Hover Overlay with Icon */}
                                                <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                                    <Upload size={16} className="text-white" />
                                                </div>

                                                {/* Direct Upload Input */}
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                                                    title="Cambiar foto"
                                                    onChange={async (e) => {
                                                        const file = e.target.files[0];
                                                        if (file) {
                                                            try {
                                                                const compressed = await compressImage(file, 300, 0.7);
                                                                updateUser(user.id, { avatar: compressed });
                                                            } catch (error) {
                                                                console.error("Error compressing:", error);
                                                                alert("Error al procesar la imagen.");
                                                            }
                                                        }
                                                    }}
                                                />
                                            </div>
                                            <div className={`absolute -bottom-1 -right-1 p-1 rounded-full ${user.role === 'owner' ? 'bg-purple-500 text-white' : (user.role === 'admin' ? 'bg-brand-gold text-brand-deep' : 'bg-brand-light/20 text-brand-light')} z-10 pointer-events-none`}>
                                                <Shield size={10} />
                                            </div>
                                        </div>
                                        <div className="flex gap-2">
                                            <button onClick={() => openModal(user)} className="text-brand-light/50 hover:text-brand-gold transition-colors"><Edit size={16} /></button>

                                            {/* Protected User Logic */}
                                            {(user.role === 'owner' || user.email === 'admin@signature.com') ? (
                                                <div title={t('users.protectedUser')} className="text-brand-gold/50 cursor-help">
                                                    <ShieldAlert size={16} />
                                                </div>
                                            ) : (
                                                isAdmin && user.id !== currentUser.id && (
                                                    <button onClick={() => deleteUser(user.id)} className="text-brand-light/50 hover:text-red-500 transition-colors"><Trash2 size={16} /></button>
                                                )
                                            )}
                                        </div>
                                    </div>

                                    <h3 className="font-bold text-lg text-brand-light mb-1">{user.name || 'Sin Nombre'}</h3>
                                    <p className="text-brand-light/60 text-sm mb-4">{user.email || 'Sin Email'}</p>

                                    <div className="flex items-center justify-between pt-4 border-t border-white/10 text-xs text-brand-light/50">
                                        <div className="flex items-center gap-1">
                                            <Shield size={12} />
                                            <span className="uppercase font-bold tracking-wider">{user.role}</span>
                                        </div>
                                        <div className="flex items-center gap-1" title="Última actividad">
                                            <Clock size={12} />
                                            <span>{formatDate(user.lastActivity)}</span>
                                        </div>
                                    </div>
                                </div>
                            </Card>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>

            <AnimatePresence>
                {isModalOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm"
                    >
                        <motion.div
                            initial={{ scale: 0.9, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.9, y: 20 }}
                            className="w-full max-w-md"
                        >
                            <Card>
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="text-xl font-bold text-brand-light">
                                        {editingUser ? t('users.editUser') : t('users.newUser')}
                                    </h3>
                                    <button onClick={closeModal} className="text-brand-light/50 hover:text-red-500">
                                        <span className="text-2xl">&times;</span>
                                    </button>
                                </div>
                                <form onSubmit={handleSubmit} className="space-y-4">
                                    <div className="flex justify-center mb-4">
                                        <div className="relative group">
                                            <div className="w-24 h-24 rounded-full bg-brand-deep border-2 border-brand-light/20 flex items-center justify-center overflow-hidden relative">
                                                {formData.avatar ? (
                                                    <img src={formData.avatar} alt="Preview" className="w-full h-full object-cover" />
                                                ) : (
                                                    <span className="text-2xl font-bold text-brand-light/40">
                                                        {formData.name ? formData.name.charAt(0).toUpperCase() : 'U'}
                                                    </span>
                                                )}

                                                {/* Overlay with Icon */}
                                                <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                                    <Upload size={20} className="text-white" />
                                                </div>

                                                {/* Actual Input on top */}
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                                                    onChange={async (e) => {
                                                        const file = e.target.files[0];
                                                        if (file) {
                                                            try {
                                                                const compressed = await compressImage(file, 300, 0.7);
                                                                setFormData({ ...formData, avatar: compressed });
                                                            } catch (error) {
                                                                console.error("Error compressing:", error);
                                                                alert("Error al procesar la imagen.");
                                                            }
                                                        }
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <Input
                                        label={t('users.form.fullName')} placeholder={t('users.placeholders.name')} required
                                        value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    />
                                    <Input
                                        label={t('users.form.email')} type="email" placeholder={t('users.placeholders.email')} required
                                        value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })}
                                    />
                                    <Input
                                        label={t('users.form.password')} type="text" placeholder={t('users.placeholders.password')} required={!editingUser}
                                        value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })}
                                    />
                                    <div className="space-y-1">
                                        <label className="text-sm font-medium text-brand-light/80 ml-1">{t('users.form.role')}</label>
                                        <select
                                            className="w-full bg-brand-deep border border-brand-light/10 rounded-lg py-3 px-4 text-brand-light focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                            value={formData.role}
                                            onChange={e => setFormData({ ...formData, role: e.target.value })}
                                            disabled={!isAdmin}
                                        >
                                            <option value="user">{t('users.roles.user')}</option>
                                            <option value="admin">{t('users.roles.admin')}</option>
                                            <option value="owner">{t('users.roles.owner')}</option>
                                        </select>
                                    </div>

                                    <div className="flex justify-end gap-3 mt-6">
                                        <Button type="button" variant="secondary" onClick={closeModal}>{t('common.cancel')}</Button>
                                        <Button type="submit" className="bg-brand-gold hover:bg-brand-gold/80 text-brand-deep">{t('common.save')}</Button>
                                    </div>
                                </form>
                            </Card>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default Users;
