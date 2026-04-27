from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path("admin/", admin.site.urls),
    path("", include("uploader.urls")),
    path('health/', include('health_check.urls')),
    path("", include("vanna_adapter.urls")),  # Include vanna_adapter URLs
    path("", include("user_management.urls")),  # Include user_management URLs
    path("api/chat/", include("chat.urls")),  # Include chat URLs
]

urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
