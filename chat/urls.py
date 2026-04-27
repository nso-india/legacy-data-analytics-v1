from django.urls import path
from .views import ChatListCreateAPIView, MessageListAPIView, ChatDeleteAPIView, CreateTableSpecificChatView, CreateChatWithSelectedTablesView, ChatDetailAPIView, LanguageListView

app_name = 'chat'

urlpatterns = [
    path('chats/', ChatListCreateAPIView.as_view(), name='chat-list-create'),
    path('chats/<int:chat_id>/', ChatDetailAPIView.as_view(), name='chat-detail'),
    path('chats/<int:chat_id>/messages/', MessageListAPIView.as_view(), name='message-list'),
    path('chats/<int:chat_id>/delete/', ChatDeleteAPIView.as_view(), name='chat-delete'),
    path('chats/create-table-specific/', CreateTableSpecificChatView.as_view(), name='create-table-specific'),
    path('chats/create-with-selected-tables/', CreateChatWithSelectedTablesView.as_view(), name='create-with-selected-tables'),
    path('languages/', LanguageListView.as_view(), name='language-list'),
]
