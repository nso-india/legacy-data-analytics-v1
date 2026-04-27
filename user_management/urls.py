from django.urls import path
from . import views

app_name = 'user_management'

urlpatterns = [
    # Public signup and verification endpoints
    path("api/signup/", views.UserSignupView.as_view(), name="user-signup"),
    path("api/verify-email/", views.EmailVerificationView.as_view(), name="verify-email"),
    path("api/resend-verification/", views.ResendEmailVerificationView.as_view(), name="resend-verification"),

    # Password reset
    path("api/password-reset/", views.PasswordResetRequestView.as_view(), name="password-reset-request"),
    path("api/password-reset/confirm/", views.PasswordResetConfirmView.as_view(), name="password-reset-confirm"),
    
    # User CRUD operations
    path('api/users/', views.UserListCreateView.as_view(), name='user-list-create'),
    path('api/users/<int:user_id>/', views.UserDetailView.as_view(), name='user-detail'),

    # User role and permissions
    path('api/users/me/role/', views.UserRoleCheckView.as_view(), name='user-role-check'),

    # Bulk operations
    path('api/users/bulk-create/', views.BulkUserCreateView.as_view(), name='bulk-user-create'),
    path('api/users/template/', views.BulkUserTemplateView.as_view(), name='user-template'),

    # User activation/deactivation
    path('api/users/<int:user_id>/activate/', views.UserActivateView.as_view(), name='activate-user'),
    path('api/users/<int:user_id>/deactivate/', views.UserDeactivateView.as_view(), name='deactivate-user'),
    # Password management
    path('api/users/<int:user_id>/change-password/', views.UserChangePasswordView.as_view(), name='change-user-password'),
    # Statistics
    path('api/users/stats/', views.UserStatsView.as_view(), name='user-stats'),
]
